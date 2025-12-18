require('dotenv').config();
const { GoogleAuth } = require('google-auth-library');

async function testAuth() {
    try {
        console.log('Creds file:', process.env.GOOGLE_APPLICATION_CREDENTIALS);
        const auth = new GoogleAuth({ scopes: 'https://www.googleapis.com/auth/cloud-platform' });
        const projectId = await auth.getProjectId();
        console.log('Successfully retrieved Project ID:', projectId);

        const client = await auth.getClient();
        const token = await client.getAccessToken();
        console.log('Successfully retrieved Access Token');
    } catch (err) {
        console.error('Auth Test Failed:', err);
    }
}

testAuth();
