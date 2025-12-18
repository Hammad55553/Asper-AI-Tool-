document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const btn = document.getElementById('submitBtn');
    const errorEl = document.getElementById('error');

    btn.disabled = true;
    btn.innerText = 'Verifying...';
    errorEl.classList.remove('visible');

    try {
        const res = await fetch('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        if (res.ok) {
            window.location.href = '/';
        } else {
            errorEl.textContent = 'Invalid username or password';
            errorEl.classList.add('visible');
        }
    } catch (err) {
        errorEl.textContent = 'Connection error. Try again.';
        errorEl.classList.add('visible');
    } finally {
        btn.disabled = false;
        btn.innerText = 'Sign In';
    }
});
