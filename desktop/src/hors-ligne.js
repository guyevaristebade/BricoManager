const link = document.querySelector('a');
link.href = new URLSearchParams(location.search).get('start');
link.focus();
// Repart tout seul quand le réseau revient.
addEventListener('online', () => link.click());
