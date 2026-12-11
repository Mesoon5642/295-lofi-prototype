import mongoose from 'mongoose'

const { Schema } = mongoose

// Wrong-password count for one key ('user:<username>' at sign-in, 'session:<id>' at
// unlock), kept in MongoDB so a lockout survives an API restart and is shared by every
// API process. `first` is when the current window of failures began; `expiresAt` is
// when it ends, and a TTL index has MongoDB delete the record then, so keys that are
// never tried again don't pile up.
const loginFailureSchema = new Schema({
  _id: { type: String, required: true },
  first: { type: Date, required: true },
  count: { type: Number, required: true, min: 1 },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
})

export const LoginFailure = mongoose.model('LoginFailure', loginFailureSchema, 'loginFailures')
