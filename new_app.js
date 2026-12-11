/* ========================================
   CONTADOR DE VISITAS
======================================== */

async function updateVisitCount() {
    const baseURL = 'https://abacus.jasoncameron.dev';
    const counter = 'biblioteca-korym/visitas-v2';
    const storageKey = 'korym-last-visit-v2';

    const now = Date.now();
    const lastVisit = Number(
        localStorage.getItem(storageKey) || 0
    );

    const interval = 24 * 60 * 60 * 1000;
    const newVisit = now - lastVisit >= interval;

    const action = newVisit ? 'hit' : 'get';

    try {
        const response = await fetch(
            `${baseURL}/${action}/${counter}`,
            { cache: 'no-store' }
        );

        if (!response.ok) return;

        const data = await response.json();

        if (Number.isFinite(Number(data.value))) {
            document.getElementById('visitCount').textContent =
                Number(data.value).toLocaleString('pt-BR');

            if (newVisit) {
                localStorage.setItem(storageKey, String(now));
            }
        }
    } catch (error) {
        console.warn('Contador indisponível:', error);
    }
}

updateVisitCount();


/* ========================================
   CATALOGO DE LIVROS
======================================== */

const books = {
    origem: {
        title: 'A Origem',
        file: 'origem.json'
    },
    ascensao: {
        title: 'A Ascensão',
        file: 'ascensao.json'
    },
    voryar: {
        title: 'A Era dos Voryar',
        file: 'voryar.json'
    },
    koryn: {
        title: 'O Primeiro Koryn',
        file: 'koryn.json'
    },
    retorno: {
        title: 'O Retorno do Norte',
        file: 'retorno.json'
    }
};


/* ========================================
   SELECAO DE LIVROS
======================================== */

const reader = document.getElementById('reader');

function selectBook(bookId, updateURL = true) {
    const book = books[bookId];

    if (!book) return;

    if (updateURL) {
        const url = new URL(window.location.href);

        url.searchParams.set('livro', bookId);
        url.searchParams.delete('capitulo');

        history.pushState({}, '', url);
    }

    reader.style.backgroundImage = 'none';

    reader.innerHTML = `
    <div class="reader-heading">
        <button id="back-button"
                title="Voltar à biblioteca"
                aria-label="Voltar à biblioteca">
            &#8592;
        </button>
        <h2>${book.title}</h2>
    </div>
`;

document.getElementById('back-button')
    .addEventListener('click', () => {
        const url = new URL(window.location.href);

        url.searchParams.delete('livro');
        url.searchParams.delete('capitulo');

        history.pushState({}, '', url);
        restoreNavigation();
    });
    mostrarIndice(bookId); 
}

document.querySelectorAll('#books [data-book]')
    .forEach(cover => {
        cover.addEventListener('click', () => {
            selectBook(cover.dataset.book);
        });
    });


/* ========================================
   NAVEGACAO PELA URL
======================================== */

function restoreNavigation() {
    const params = new URLSearchParams(
        window.location.search
    );

    const bookId = params.get('livro');

    if (bookId && books[bookId]) {
        selectBook(bookId, false);
    } else {
        reader.innerHTML = '';
        reader.style.backgroundImage = '';
    }
}

window.addEventListener(
    'popstate',
    restoreNavigation
);

restoreNavigation();

/* CARREGAMENTO DOS LIVROS */

async function carregarLivro(arquivo) {
    const resposta = await fetch(arquivo);

    if (!resposta.ok) {
        throw new Error("Erro ao carregar o livro");
    }

    return await resposta.json();
}

async function mostrarIndice(bookId) {
    const book = books[bookId];

    try {
        const dados = await carregarLivro(book.file);

        const capitulos = Array.isArray(dados)
            ? dados
            : dados.chapters;

        if (!Array.isArray(capitulos)) {
            throw new Error("Estrutura de capítulos não reconhecida");
        }

        if (new URLSearchParams(window.location.search)
            .get('livro') !== bookId) return;

        reader.insertAdjacentHTML('beforeend', `
            <div class="chapter-index">
                ${capitulos.map(capitulo => `
                    <div class="chapter-item"
                        onclick="abrirCena('${bookId}', ${capitulo.n})">
                        ${String(capitulo.n).padStart(3, '0')}
                        — ${capitulo.title}
                    </div>
                `).join('')}
            </div>
        `);
    } catch (erro) {
        console.error(erro);
    }
}
/* ABERTURA DAS CENAS */

async function abrirCena(bookId, numero) {
    const book = books[bookId];

    try {
        const dados = await carregarLivro(book.file);
        const capitulos = Array.isArray(dados)
            ? dados
            : dados.chapters;

        const cena = capitulos.find(
            item => Number(item.n) === Number(numero)
        );

        if (!cena) return;

        const url = new URL(window.location.href);
        url.searchParams.set('livro', bookId);
        url.searchParams.set(
            'capitulo',
            String(numero).padStart(3, '0')
        );

        history.pushState({}, '', url);

        reader.innerHTML = `
            <div class="reader-heading">
                <button id="back-button"
                    onclick="selectBook('${bookId}')">
                    &#8592;
                </button>
                <h2>${book.title}</h2>
            </div>

            <article class="chapter-content">
                <h3>
                    ${String(numero).padStart(3, '0')}
                    — ${cena.title}
                </h3>

                ${cena.html}
            </article>
        `;

        reader.scrollTop = 0;

    } catch (erro) {
        console.error(erro);
    }
}