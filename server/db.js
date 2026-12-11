import { mkdir, readFile, writeFile } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'

const DEFAULT_DATA_DIR = fileURLToPath(new URL('../.data/mongo', import.meta.url))
const REPLICA_SET = 'rs0'
const PORT_FILE = 'embedded-port'

// Queries run inside withTransaction() pick up its session automatically, so the
// repository doesn't have to pass `{ session }` to every call.
mongoose.set('transactionAsyncLocalStorage', true)

let embedded = null
let transactions = false

// A free TCP port on this machine, chosen by the OS.
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.unref()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })
}

// A replica set stores its member's host:port in its data files, so a saved one must
// restart on the same port. The port is kept next to the data in `embedded-port`.
async function embeddedPort(dbPath) {
  if (process.env.MONGODB_EMBEDDED_PORT) return Number(process.env.MONGODB_EMBEDDED_PORT)
  const portFile = path.join(dbPath, PORT_FILE)
  const saved = Number((await readFile(portFile, 'utf8').catch(() => '')).trim())
  if (Number.isInteger(saved) && saved > 0) {
    if (!(await isPortFree(saved))) {
      throw new Error(
        `The embedded MongoDB in ${dbPath} must run on port ${saved}, which is in use. ` +
          'Stop the other API or db:seed process (or whatever holds that port) and try again.',
      )
    }
    return saved
  }
  const port = await freePort()
  await writeFile(portFile, `${port}\n`)
  return port
}

// Whether the server can run multi-document transactions (a replica set or mongos).
async function supportsTransactions() {
  const hello = await mongoose.connection.db.admin().command({ hello: 1 })
  return typeof hello.setName === 'string' || hello.msg === 'isdbgrid'
}

// Connects Mongoose. Uses MONGODB_URI when set (a local install or Atlas). Otherwise it
// starts an embedded single-node replica set (mongodb-memory-server) that saves to
// .data/mongo, so the app runs with no database setup and can use transactions. Pass
// `persist: false` for a throwaway database (tests).
export async function connectDatabase({ uri = process.env.MONGODB_URI, persist = true } = {}) {
  let target = uri
  if (!target) {
    const { MongoMemoryReplSet } = await import('mongodb-memory-server')
    const instance = {}
    if (persist) {
      const dbPath = path.resolve(process.env.MONGODB_DATA_DIR ?? DEFAULT_DATA_DIR)
      await mkdir(dbPath, { recursive: true })
      Object.assign(instance, { dbPath, port: await embeddedPort(dbPath) })
    }
    embedded = await MongoMemoryReplSet.create({
      replSet: { count: 1, name: REPLICA_SET, storageEngine: 'wiredTiger', dbName: 'reading-game' },
      instanceOpts: [instance],
    })
    target = embedded.getUri()
  }
  await mongoose.connect(target, { dbName: uri ? undefined : 'reading-game' })
  transactions = await supportsTransactions()
  if (!transactions) {
    console.warn(
      'MongoDB: this server is a standalone instance, so multi-step writes (creating a child, ' +
        'resets, test sessions) run without a transaction. Use a replica set (Atlas, or ' +
        '`mongod --replSet`) so a failure part-way through cannot leave partial changes.',
    )
  }
  return {
    uri: target,
    embedded: embedded !== null,
    dbPath: embedded?.servers[0]?.instanceInfo?.dbPath ?? null,
    transactions,
  }
}

// Runs `work` in a MongoDB transaction: either every write inside it is saved, or none
// is. Queries inside use the transaction without passing a session. The driver may run
// `work` again on a transient error (e.g. a write conflict with another transaction), so
// it must start from a fresh read each time. Avoid Promise.all inside: one transaction
// runs one operation at a time. Without transaction support (a standalone MONGODB_URI)
// `work` runs directly. Called inside another withTransaction, it joins that one.
export async function withTransaction(work) {
  if (!transactions || inTransaction()) return work()
  return mongoose.connection.transaction(() => work())
}

function inTransaction() {
  return mongoose.transactionAsyncLocalStorage?.getStore()?.session?.inTransaction() === true
}

export async function disconnectDatabase() {
  await mongoose.disconnect()
  transactions = false
  if (embedded) {
    await embedded.stop()
    embedded = null
  }
}
