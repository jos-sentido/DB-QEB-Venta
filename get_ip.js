import http from 'http';

http.get('http://ifconfig.me', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => console.log('IP de salida del servidor:', data));
}).on('error', (err) => console.error('Error:', err.message));
