import { MongoClient, type Db, type Collection } from "mongodb"
import type { Applicant, Enrollment } from "./types"

let client: MongoClient
let db: Db

export async function connectToDatabase(): Promise<Db> {
  if (db) {
    return db
  }

  try {
    client = new MongoClient(process.env.MONGODB_URI!)
    await client.connect()
    db = client.db(process.env.MONGODB_DB || "freecourses")

    console.log("Connected to MongoDB")
    return db
  } catch (error) {
    console.error("Failed to connect to MongoDB:", error)
    throw error
  }
}

export async function getApplicantsCollection(): Promise<Collection<Applicant>> {
  const database = await connectToDatabase()
  return database.collection<Applicant>("applicants")
}

export async function getEnrollmentsCollection(): Promise<Collection<Enrollment>> {
  const database = await connectToDatabase()
  return database.collection<Enrollment>("enrollments")
}

export async function closeDatabaseConnection(): Promise<void> {
  if (client) {
    await client.close()
  }
}
