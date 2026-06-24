import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from './env';


const adapter = new PrismaPg({connectionString: env.DATABASE_URL});
export const prisma = new PrismaClient({adapter});

export async function connectDB() {

    try {
        await prisma.$connect();
        console.log("Connected to the database successfully.");
        return true

    } catch (error) {
        console.error("Error connecting to the database:", error);
        return false;
    }
    

}



