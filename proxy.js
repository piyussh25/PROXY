const express = require('express');
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
const cors = require('cors');

const app = express();
const PORT = 3001; // Or any other port you prefer for your proxy

app.use(express.json());
app.use(cors()); // Enable CORS for all routes

app.post('/loginstudent', async (req, res) => {
    const { studentId, password } = req.body;

    try {
        // Step 1: Login request
        const loginResponse = await fetch('https://nss-attendance-backend.vercel.app/api/loginstudent', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ studentId, password })
        });

        const loginData = await loginResponse.json();
        console.log('Full login response from backend:', loginData);

        if (!loginResponse.ok) {
            return res.status(loginResponse.status).json(loginData);
        }

        // Extract studentToken from set-cookie header
        const setCookieHeader = loginResponse.headers.get('set-cookie');
        console.log('Set-Cookie header:', setCookieHeader);
        let studentToken = '';
        if (setCookieHeader) {
            const tokenMatch = setCookieHeader.match(/studentToken=([^;]+)/);
            if (tokenMatch && tokenMatch[1]) {
                studentToken = tokenMatch[1];
            }
        }

        if (!studentToken) {
            console.error('studentToken not found in login response');
            return res.status(500).json({ message: 'Login successful, but token not found.' });
        }

        let userId = '';
        try {
            const tokenParts = studentToken.split('.');
            if (tokenParts.length === 3) {
                const decodedPayload = Buffer.from(tokenParts[1], 'base64').toString('utf8');
                const payload = JSON.parse(decodedPayload);
                if (payload.id) {
                    userId = payload.id;
                }
            }
        } catch (e) {
            console.error('Error decoding studentToken:', e);
        }

        // Step 2: Fetch logged-in user record using the token
        console.log('Sending Cookie header:', `studentToken=${studentToken}`);
        console.log('Sending payload to loggedinuserrecord:', { id: userId });
        const userRecordResponse = await fetch('https://nss-attendance-backend.vercel.app/api/loggedinuserrecord', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': `studentToken=${studentToken}` // Send the token as a cookie
            },
            body: JSON.stringify({ id: userId }) // Sending ID in the body
        });

        const userRecordData = await userRecordResponse.json();
        console.log('User record response from backend:', userRecordData);

        if (!userRecordResponse.ok) {
            return res.status(userRecordResponse.status).json(userRecordData);
        }

        // Combine data or send userRecordData directly if it contains attendance
        // For now, let's send the userRecordData as it likely contains the details we need
        res.json({ ...loginData, userRecord: userRecordData });

    } catch (error) {
        console.error('Error proxying request:', error);
        res.status(500).json({ message: 'Error fetching attendance data' });
    }
});

app.listen(PORT, () => {
    console.log(`Proxy server listening on port ${PORT}`);
});
