
import { Queue } from "bullmq";
import { bullMqConnection } from "../config/redis";



export const REPORTS_QUEUE = "reports";
export const REPORT_REQUESTED_JOB = "REPORT_REQUESTED";


export type ReportRequestedJob = {
    reportId: string;
}


export const reportQueue=new Queue<ReportRequestedJob>(REPORTS_QUEUE,{
    connection: bullMqConnection,
})

export async function addReportRequestedJob(reportId:string){
    await reportQueue.add(REPORT_REQUESTED_JOB,
        {reportId},
        {
            attempts:3,
            backoff:{
                type:"exponential",
                delay:1000,
            },
            removeOnComplete:true,
            removeOnFail:{
                count:100,
            },
        }
    )
}
