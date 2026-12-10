import mongoose from 'mongoose'

const { Schema } = mongoose

// Wrong-password count for one key ('user:<username>' at sign-in, 'session:<id>' at
// unlock), kept in MongoDB so a lockout survives an API restart and is shared by every
// API process. `first` is when the current window of failures began.
const loginFailureSchema = new Schema({
  _id: { type: String, required: true },
  first: { type: Date, required: true },
  count: { type: Number, required: true, min: 1 },
})

export const LoginFailure = mongoose.model('LoginFailure', loginFailureSchema, 'loginFailures')
