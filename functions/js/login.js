document.querySelector('form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const response = await fetch('/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            username: data.get('username'),
            password: data.get('password')
        })
    });

    if (response.ok) {
        window.location.href = '/welcome.html';
    } else {
        document.getElementById('errorMsg').textContent = 'Invalid username and/or password';
    }
});