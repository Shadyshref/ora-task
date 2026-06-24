import 'dotenv/config';

import http from 'node:http';
import { env } from './config/env';
import { connectDB } from './config/db';
import app from './app';
import { connectRedis } from './config/redis';


const port= env.PORT || 4000;


async function connect(){
    const dbConnected = await connectDB();
    await connectRedis();


    if(!dbConnected){
       console.error('Cannot start server without database connection');
        process.exit(1);
    }
    
    app.listen(port, () => {
        console.log(`Server is running on port ${port}`);
    });
}

connect().catch((error) => {
    console.error('Error starting server:', error);
    process.exit(1);
});