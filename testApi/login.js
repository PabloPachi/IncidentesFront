// Prueba manual contra el backend local: inicia sesión y crea un ticket.
// Uso: node testApi/login.js
async function login() {
  const response = await fetch('http://localhost:5130/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'psep.carlos@gmail.com', password: 'contraseña' }),
  });
  if (!response.ok) throw new Error(`Error al iniciar sesión: ${response.status}`);
  // El JWT llega en la cookie X-Access-Token, no en el cuerpo.
  return response.headers.getSetCookie()[0].split(';')[0];
}

async function createTicket() {
  const cookie = await login();
  const response = await fetch('http://localhost:5272/api/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ title: 'Ticket de prueba', technicalError: 'Descripción de prueba' }),
  });
  if (!response.ok) throw new Error(`No se pudo crear el ticket: ${response.status}`);
  console.log(await response.json());
}

createTicket().catch(error => { console.error(error); process.exitCode = 1; });
