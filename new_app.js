/* ========================================
   CONTADOR DE VISITAS
======================================== */

async function updateVisitCount() {
    const baseURL = 'https://abacus.jasoncameron.dev';
    const counter = 'biblioteca-korym/visitas-v2';
    const storageKey = 'korym-last-visit-v2';

    try {
        const now = Date.now();
        const lastVisit = Number(
            localStorage.getItem(storageKey) || 0
        );

        const interval = 24 * 60 * 60 * 1000;
        const newVisit = now - lastVisit >= interval;
        const action = newVisit ? 'hit' : 'get';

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

const reader = document.getElementById('reader');

const chapterCode = n => String(n).padStart(3, '0');

const escapeHtml = s => String(s).replace(
    /[&<>"']/g,
    x => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[x])
);

let navigationId = 0;
let currentReader = null;
let resizeTimer;

const bookCache = new Map();


/* ========================================
   CARREGAMENTO DOS LIVROS
======================================== */

async function carregarLivro(arquivo) {
    const resposta = await fetch(arquivo);

    if (!resposta.ok) {
        throw new Error('Erro ao carregar o livro');
    }

    return await resposta.json();
}

async function carregarCapitulos(bookId) {
    if (!bookCache.has(bookId)) {
        const promise = carregarLivro(books[bookId].file)
            .then(dados => {
                const capitulos = Array.isArray(dados)
                    ? dados
                    : dados.chapters;

                if (!Array.isArray(capitulos)) {
                    throw new Error(
                        'Estrutura de capítulos não reconhecida'
                    );
                }

                return capitulos;
            })
            .catch(erro => {
                bookCache.delete(bookId);
                throw erro;
            });

        bookCache.set(bookId, promise);
    }

    return await bookCache.get(bookId);
}


/* ========================================
   SELECAO DE LIVROS
======================================== */

function selectBook(bookId, updateURL = true) {
    const book = books[bookId];

    if (!book) return;

    const currentNavigation = ++navigationId;
    currentReader = null;

    if (updateURL) {
        const url = new URL(window.location.href);

        url.searchParams.set('livro', bookId);
        url.searchParams.delete('capitulo');

        history.pushState({}, '', url);
    }

    reader.classList.remove('reading-mode');
    reader.style.backgroundImage = 'none';

    reader.innerHTML = `
        <div class="reader-heading">

            <button id="back-button"
                    onclick="voltarHome()"
                    title="Voltar à biblioteca"
                    aria-label="Voltar à biblioteca">
                &#8592;
            </button>

            <h2>${book.title}</h2>

        </div>
    `;

    reader.scrollTop = 0;

    mostrarIndice(bookId, currentNavigation);
}


/* ========================================
   INDICE DOS CAPITULOS
======================================== */

async function mostrarIndice(bookId, currentNavigation) {
    try {
        const capitulos = await carregarCapitulos(bookId);

        if (currentNavigation !== navigationId) return;

        reader.insertAdjacentHTML('beforeend', `
            <div class="chapter-index">

                ${capitulos.map(capitulo => `
                    <div class="chapter-item"
                         role="button"
                         tabindex="0"
                         onclick="abrirCena('${bookId}', ${Number(capitulo.n)})">

                        ${chapterCode(capitulo.n)}
                        — ${escapeHtml(capitulo.title)}

                    </div>
                `).join('')}

            </div>
        `);

        reader.querySelectorAll('.chapter-item')
            .forEach(item => {
                item.addEventListener('keydown', event => {
                    if (
                        event.key === 'Enter' ||
                        event.key === ' '
                    ) {
                        event.preventDefault();
                        item.click();
                    }
                });
            });

    } catch (erro) {
        console.error(erro);

        if (currentNavigation === navigationId) {
            reader.insertAdjacentHTML(
                'beforeend',
                '<p>Não foi possível carregar o índice.</p>'
            );
        }
    }
}


/* ========================================
   ABERTURA DAS CENAS
======================================== */

async function abrirCena(
    bookId,
    numero,
    updateURL = true,
    lastPage = false
) {
    const book = books[bookId];

    if (!book) return;

    const currentNavigation = ++navigationId;
    currentReader = null;

    try {
        const capitulos = await carregarCapitulos(bookId);

        if (currentNavigation !== navigationId) return;

        const idx = capitulos.findIndex(
            item => Number(item.n) === Number(numero)
        );

        if (idx < 0) {
            const url = new URL(window.location.href);

            url.searchParams.set('livro', bookId);
            url.searchParams.delete('capitulo');

            history.replaceState({}, '', url);
            selectBook(bookId, false);
            return;
        }

        const cena = capitulos[idx];

        if (updateURL) {
            const url = new URL(window.location.href);

            url.searchParams.set('livro', bookId);
            url.searchParams.set(
                'capitulo',
                chapterCode(numero)
            );

            history.pushState({}, '', url);
        }

        reader.style.backgroundImage = 'none';
        reader.classList.add('reading-mode');

        reader.innerHTML = `
            <div class="reader-heading">

                <div class="reader-actions">

                    <button onclick="voltarHome()"
                            title="Página inicial"
                            aria-label="Página inicial">
                        &#8962;
                    </button>

                    <button onclick="selectBook('${bookId}')"
                            title="Índice do livro"
                            aria-label="Índice do livro">
                        &#9776;
                    </button>

                </div>

                <h2>${book.title}</h2>

            </div>

            <div class="scene-heading">
                <h3>
                    ${chapterCode(numero)}
                    — ${escapeHtml(cena.title)}
                </h3>

                <div id="scene-date"></div>
            </div>

            <div class="paged-book">

                <article class="paged-sheet">
                    <div class="paged-content"
                         id="pageLeft"></div>
                </article>

                <article class="paged-sheet"
                         id="rightSheet">
                    <div class="paged-content"
                         id="pageRight"></div>
                </article>

            </div>

            <nav class="paged-controls"
                 aria-label="Navegação de páginas">

                <button id="prevPage"
                        onclick="movePage(-1)">
                    ← Anterior
                </button>

                <span id="pageStatus"
                      aria-live="polite"></span>

                <button id="nextPage"
                        onclick="movePage(1)">
                    Próxima →
                </button>

            </nav>
        `;

        const blocks = makeBlocks(cena.html);

        // Separa a data e o local da narrativa.
        const first = blocks[0];

        if (
            first &&
            first.tagName === 'P' &&
            first.querySelector('strong, b') &&
            /\bFK\b/i.test(first.textContent)
        ) {
            document.getElementById('scene-date').textContent =
                first.textContent.trim();

            blocks.shift();
        }

        currentReader = {
            bookId,
            numero,
            idx,
            capitulos,
            blocks,
            pages: [],
            position: 0
        };

        reader.scrollTop = 0;

        requestAnimationFrame(() => {
            if (currentNavigation !== navigationId) return;

            buildPages();

            if (lastPage && currentReader) {
                const step = pageStep();

                currentReader.position =
                    Math.floor(
                        (currentReader.pages.length - 1) / step
                    ) * step;

                showPages();
            }
        });

    } catch (erro) {
        console.error(erro);

        if (currentNavigation === navigationId) {
            currentReader = null;

            reader.classList.remove('reading-mode');
            reader.style.backgroundImage = 'none';

            reader.innerHTML = `
                <p>Não foi possível carregar a cena.</p>

                <button onclick="selectBook('${bookId}')">
                    Voltar ao índice
                </button>
            `;
        }
    }
}


/* ========================================
   PREPARACAO DOS PARAGRAFOS
======================================== */

function makeBlocks(html) {
    const holder = document.createElement('div');
    holder.innerHTML = html;

    const blocks = [];

    for (const node of Array.from(holder.childNodes)) {

        if (node.nodeType === 3) {
            const text = node.textContent.trim();

            if (text) {
                const p = document.createElement('p');
                p.textContent = text;
                blocks.push(p);
            }

        } else if (node.nodeType === 1) {

            if (
                node.tagName === 'DIV' &&
                node.classList.contains('chapter-body')
            ) {
                blocks.push(
                    ...Array.from(node.children)
                        .map(x => x.cloneNode(true))
                );

            } else {
                blocks.push(node.cloneNode(true));
            }
        }
    }

    return blocks;
}


/* ========================================
   PAGINACAO AUTOMATICA
======================================== */

function pageStep() {
    return window.matchMedia('(max-width: 680px)').matches
        ? 1
        : 2;
}

function buildPages() {
    const s = currentReader;

    if (!s) return;

    const left = document.getElementById('pageLeft');
    const rightSheet = document.getElementById('rightSheet');

    if (!left || !rightSheet) return;

    rightSheet.hidden = pageStep() === 1;

    const measure = document.createElement('div');

    measure.className = 'paged-content paged-measure';
    measure.style.width = left.clientWidth + 'px';
    measure.style.height = left.clientHeight + 'px';

    document.body.appendChild(measure);

    const pages = [];

    let page = document.createElement('div');
    page.className = 'paged-inner';

    measure.appendChild(page);

    const available = () =>
        measure.clientHeight -
        parseFloat(getComputedStyle(measure).paddingTop) -
        parseFloat(getComputedStyle(measure).paddingBottom);

    const fits = () =>
        page.scrollHeight <= available() + 1;

    const finish = () => {
        if (page.childNodes.length) {
            pages.push(page.innerHTML);
        }

        page = document.createElement('div');
        page.className = 'paged-inner';

        measure.replaceChildren(page);
    };

    const addBlock = block => {
        page.appendChild(block);

        if (fits()) return;

        page.removeChild(block);

        if (page.childNodes.length) {
            finish();
            page.appendChild(block);

            if (fits()) return;

            page.removeChild(block);
        }

        // Divide parágrafos maiores que uma página.
        const words = (block.textContent || '')
            .trim()
            .split(/\s+/)
            .filter(Boolean);

        if (!words.length) {
            page.appendChild(block);
            finish();
            return;
        }

        const tag = /^(P|BLOCKQUOTE|LI)$/.test(block.tagName)
            ? block.tagName
            : 'P';

        let start = 0;

        while (start < words.length) {
            let low = 1;
            let high = words.length - start;
            let best = 0;
            let element = null;

            while (low <= high) {
                const mid = Math.floor((low + high) / 2);

                const candidate = document.createElement(tag);

                candidate.textContent = words
                    .slice(start, start + mid)
                    .join(' ');

                page.appendChild(candidate);

                const ok = fits();

                page.removeChild(candidate);

                if (ok) {
                    best = mid;
                    element = candidate;
                    low = mid + 1;
                } else {
                    high = mid - 1;
                }
            }

            if (!best) {
                if (page.childNodes.length) {
                    finish();
                    continue;
                }

                best = 1;
                element = document.createElement(tag);
                element.textContent = words[start];
            }

            page.appendChild(element);

            start += best;

            if (start < words.length) {
                finish();
            }
        }
    };

    try {
        for (const block of s.blocks) {
            addBlock(block.cloneNode(true));
        }

        finish();

    } finally {
        measure.remove();
    }

    s.pages = pages.length ? pages : [''];

    const step = pageStep();

    s.position = Math.min(
        Math.floor(s.position / step) * step,
        Math.floor((s.pages.length - 1) / step) * step
    );

    showPages();
}


/* ========================================
   EXIBICAO DAS PAGINAS
======================================== */

function showPages() {
    const s = currentReader;

    if (!s) return;

    const step = pageStep();

    const left = document.getElementById('pageLeft');
    const right = document.getElementById('pageRight');
    const rightSheet = document.getElementById('rightSheet');

    if (!left || !right) return;

    left.innerHTML = `
        <div class="paged-inner">
            ${s.pages[s.position] || ''}
        </div>
    `;

    right.innerHTML = step === 1
        ? ''
        : `
            <div class="paged-inner">
                ${s.pages[s.position + 1] || ''}
            </div>
        `;

    rightSheet.hidden = step === 1;

    left.scrollTop = 0;
    right.scrollTop = 0;

    const total = s.pages.length;
    const end = Math.min(total, s.position + step);

    document.getElementById('pageStatus').textContent =
        `Página${end > s.position + 1 ? 's' : ''} ` +
        `${s.position + 1}` +
        `${end > s.position + 1 ? '–' + end : ''}` +
        ` de ${total}`;

    const prev = document.getElementById('prevPage');
    const next = document.getElementById('nextPage');

    prev.disabled = s.position === 0 && s.idx === 0;

    prev.textContent =
        s.position === 0 && s.idx > 0
            ? '← Cena anterior'
            : '← Anterior';

    next.textContent = s.position + step >= total
        ? (
            s.idx < s.capitulos.length - 1
                ? 'Próxima cena →'
                : 'Voltar ao índice →'
        )
        : 'Próxima →';
}


/* ========================================
   NAVEGACAO ENTRE PAGINAS
======================================== */

function movePage(direction) {
    const s = currentReader;

    if (!s) return;

    const step = pageStep();

    if (direction > 0) {

        if (s.position + step < s.pages.length) {
            s.position += step;
            showPages();

        } else if (s.idx + 1 < s.capitulos.length) {

            abrirCena(
                s.bookId,
                s.capitulos[s.idx + 1].n
            );

        } else {
            selectBook(s.bookId);
        }

    } else if (s.position > 0) {

        s.position = Math.max(0, s.position - step);
        showPages();

    } else if (s.idx > 0) {

        abrirCena(
            s.bookId,
            s.capitulos[s.idx - 1].n,
            true,
            true
        );
    }
}


/* ========================================
   RETORNO A BIBLIOTECA
======================================== */

function voltarHome() {
    const url = new URL(window.location.href);

    url.searchParams.delete('livro');
    url.searchParams.delete('capitulo');

    history.pushState({}, '', url);

    restoreNavigation();
}


/* ========================================
   NAVEGACAO PELA URL
======================================== */

function restoreNavigation() {
    const params = new URLSearchParams(
        window.location.search
    );

    const bookId = params.get('livro');
    const numero = params.get('capitulo');

    if (bookId && Object.hasOwn(books, bookId)) {

        if (numero) {
            abrirCena(bookId, Number(numero), false);
        } else {
            selectBook(bookId, false);
        }

    } else {

        navigationId++;
        currentReader = null;

        reader.classList.remove('reading-mode');
        reader.innerHTML = '';
        reader.style.backgroundImage = '';
        reader.scrollTop = 0;
    }
}


/* ========================================
   EVENTOS DE NAVEGACAO
======================================== */

document.querySelectorAll('#books [data-book]')
    .forEach(cover => {
        cover.addEventListener('click', () => {
            selectBook(cover.dataset.book);
        });
    });

window.addEventListener(
    'popstate',
    restoreNavigation
);

const readerObserver = new ResizeObserver(() => {
    clearTimeout(resizeTimer);

    resizeTimer = setTimeout(() => {
        if (!currentReader) return;

        const s = currentReader;

        const fraction = s.pages.length > 1
            ? s.position / (s.pages.length - 1)
            : 0;

        buildPages();

        const step = pageStep();

        s.position = Math.floor(
            fraction * (s.pages.length - 1) / step
        ) * step;

        showPages();

    }, 200);
});

readerObserver.observe(reader);

window.addEventListener('resize', () => {
    if (!currentReader) return;

    clearTimeout(resizeTimer);

    resizeTimer = setTimeout(buildPages, 200);
});


/* ========================================
   INICIALIZACAO
======================================== */

restoreNavigation();