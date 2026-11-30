import mongoose from "mongoose";

const connectMongo = async () => {
  try {
    await mongoose.connect(process.env.MONGO_LEGACY_URI as string);

    console.log("Connected to MongoDB ✅");
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
  }
};

export default connectMongo;

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
}
