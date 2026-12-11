/* CONTADOR DE VISITAS */

fetch(
    'https://abacus.jasoncameron.dev/hit/biblioteca-korym/visitas',
    { cache: 'no-store' }
)
.then(response => response.json())
.then(data => {
    if (Number.isFinite(Number(data.value))) {
        document.getElementById('visitCount').textContent =
            Number(data.value).toLocaleString('pt-BR');
    }
})
.catch(() => {});