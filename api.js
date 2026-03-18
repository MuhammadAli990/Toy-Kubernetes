import express from "express";
import { db } from "./db/index.js";
import { jobsTable } from "./db/schema.js";
import { eq } from "drizzle-orm";

const app = express();

// middlewares
app.use(express.json());
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: "Something went wrong!" });
});

app.get("/", (req, res) => {
    res.json({ message: "Server up and running." });
});

// Create a new job
app.post("/job", async (req, res) => {
    const {image, cmd=null, env=null, replicas=1} = req.body;
    
    const jobsToInsert = Array.from({ length: replicas }, () => ({ image, cmd, env }));
    const insertedRows = await db
    .insert(jobsTable)
    .values(jobsToInsert)
    .returning({ id: jobsTable.id });
    const jobIds = insertedRows.map(row => row.id);

    res.status(201).json({ jobIds });
});

// Get job status
app.get("/job/:id", async (req, res) => {
    const {id} = req.params;
    const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, id));
    if(!job){
        return res.status(404).json({error: "Job not found"});
    }
    res.json(job);
})

// Get all jobs
app.get("/jobs", async (req, res) => {
    const jobs = await db.select().from(jobsTable).orderBy(jobsTable.createdAt, 'desc');
    res.json(jobs);
})

app.listen(8000, () => {
    console.log("Server is running on port 8000");
});