import express from 'express';
import cors from 'cors';
import { randomUUID } from "crypto";

const app = express();

app.use(cors());
app.use(express.json());

/* If the runner doesn't call back to update the job state,
 * or the client doesn't retrieve the job data,
 * a timeout property on the job and a background function
 * to clean up stale jobs would be a solution. However, we'll
 * be moving to persistent storage anyway, so we don't need
 * to worry about pending or unretrieved jobs. It's up to the
 * client to implement a timeout.
 */
const jobs = {};

app.get('/result/:id', async (req, res) => {
	const jobId = req.params.id;
	if (!(jobId in jobs)) {
		res.sendStatus(404);
		return;
	}

	if (!("data" in jobs[jobId])) {
		res.sendStatus(202);
		return;
	}

	/* For now just forwards the runner response as is */
	res.json(jobs[jobId].data);
	delete jobs[jobId];
});

app.post('/result/:id', async (req, res) => {
	const jobId = req.params.id;
	if (!(jobId in jobs)) {
		res.sendStatus(404);
		return;
	}

	/* If the runner calls before it sends an acceptance, it
	 * makes sense to reject the request.
	 * But still not sure, what to do in the case when it calls
	 * between the operations of checking the 202 resopnse and
	 * setting the `accepted` flag.
	 */
	if (!jobs[jobId].accepted) {
		res.sendStatus(403);
		return;
	}

	/* Prevent multiple callbacks on the same job */
	if ("data" in jobs[jobId]) {
		res.sendStatus(403);
		return;
	}

	jobs[jobId].data = req.body;
	res.sendStatus(200);
});

app.post('/run', async (req, res) => {
	const { code, lang } = req.body;

	let jobId;
	try {
		jobId = randomUUID();
		jobs[jobId] = {};

		const response = await fetch('http://localhost:8000/run', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ jobId, code, lang }),
		});

		if (response.status !== 202)
			throw new Error(`Couldn't register a job. runner service returned ${response.status}`);

		jobs[jobId].accepted = true;
		res.status(202).json({ jobId });
	} catch (err) {
		console.log(err);
		if (jobId)
			delete jobs[jobId]
		res.sendStatus(500);
	}
});

app.listen(5000, () => console.log('Server Started On Port 5000'));  
