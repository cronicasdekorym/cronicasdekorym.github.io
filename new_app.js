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

        // Reconhece os formatos de metadados dos livros.
        const first = blocks[0];

        if (first && (
            first.matches('.meta, .mini') ||
            (first.tagName === 'P' &&
                first.querySelector('strong, b, em, i') &&
                /\bFK\b/i.test(first.textContent))
        )) {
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

    function collect(node) {
        if (node.nodeType === 3) {
            const text = node.textContent.trim();
            if (text) {
                const p = document.createElement('p');
                p.textContent = text;
                blocks.push(p);
            }
        } else if (node.nodeType === 1) {
            if (node.matches('div.story, div.chapter-body')) {
                Array.from(node.childNodes).forEach(collect);
            } else {
                blocks.push(node.cloneNode(true));
            }
        }
    }

    Array.from(holder.childNodes).forEach(collect);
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
/* ========================================
   ARQUIVOS DE KOR'HAL - BUSCA GLOBAL
======================================== */

const archiveWorkspace = document.getElementById('workspace');
const archivePanel = document.getElementById('context');
const archiveSearch = document.getElementById('archive-search');
const archiveResults = document.getElementById('search-results');

let archiveRecords = [];
let archiveLoaded = false;
let archiveLoading = null;
let archiveRequest = 0;


/* ========================================
   NORMALIZACAO DA PESQUISA
======================================== */

function normalizeArchiveText(text) {
    return String(text || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[’‘`´]/g, "'")
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .trim();
}


/* ========================================
   PREPARACAO DOS REGISTROS E CENAS
======================================== */

function prepareArchiveRecord(record, bookId = null) {

    const holder = document.createElement('div');
    holder.innerHTML = record.html;

    holder.querySelectorAll('br').forEach(br => {
        br.replaceWith('\n');
    });

    const first = holder.firstElementChild;

    let meta = holder.querySelector('.meta, .mini');

    if (!meta && first && first.tagName === 'P') {

        if (
            first.querySelector('strong, b, em, i') &&
            /\bFK\b/i.test(first.textContent)
        ) {
            meta = first;
        }
    }

    const period = meta
        ? meta.textContent.trim().split('\n')[0]
        : 'Período não informado';

    const paragraphs = Array.from(
        holder.querySelectorAll(
            'p, h3, h4, blockquote, li, tr'
        )
    )
        .filter(element => element !== meta)
        .map(element => {

            const copy = element.cloneNode(true);

            copy.querySelectorAll('td, th').forEach(cell => {
                cell.append(' ');
            });

            return copy.textContent.trim();
        })
        .filter(Boolean);

    const searchText = normalizeArchiveText(
        [
            record.title,
            period,
            ...paragraphs
        ].join(' ')
    );

    return {
        ...record,
        bookId,
        period,
        paragraphs,
        searchText,
        type: bookId ? 'scene' : 'record'
    };
}


/* ========================================
   CARREGAMENTO DAS SEIS FONTES
======================================== */

async function loadArchiveRecords() {

    if (archiveLoaded) return archiveRecords;
    if (archiveLoading) return archiveLoading;

    archiveLoading = (async () => {

        const sources = await Promise.all([

            carregarLivro('complemento.json')
                .then(records => records.map(record =>
                    prepareArchiveRecord(record)
                )),

            ...Object.keys(books).map(async bookId => {

                const chapters = await carregarCapitulos(bookId);

                return chapters.map(chapter =>
                    prepareArchiveRecord(chapter, bookId)
                );
            })

        ]);

        archiveRecords = sources.flat();
        archiveLoaded = true;

        return archiveRecords;

    })();

    try {
        return await archiveLoading;
    } finally {
        archiveLoading = null;
    }
}


/* ========================================
   EXPANSAO E FECHAMENTO DO PAINEL
======================================== */

function expandArchivePanel() {
    archiveWorkspace.classList.add('archive-mode');
}

function closeArchiveSearch() {

    archiveRequest++;

    archiveWorkspace.classList.remove('archive-mode');

    archiveSearch.value = '';
    archiveResults.innerHTML = '';

    archivePanel.scrollTop = 0;

    archiveSearch.blur();
}


/* ========================================
   CONTROLES DA CONSULTA
======================================== */

function createArchiveControls(showBack = false) {

    const controls = document.createElement('div');
    controls.className = 'archive-controls';

    if (showBack) {

        const back = document.createElement('button');

        back.textContent = '← Resultados';
        back.addEventListener('click', searchArchives);

        controls.appendChild(back);
    }

    const close = document.createElement('button');

    close.textContent = 'Fechar consulta ×';
    close.addEventListener('click', closeArchiveSearch);

    controls.appendChild(close);

    return controls;
}


/* ========================================
   TITULOS DAS SECOES
======================================== */

function createArchiveSection(title) {

    const heading = document.createElement('h3');

    heading.className = 'archive-section-title';
    heading.textContent = title;

    return heading;
}


/* ========================================
   BOTOES DOS RESULTADOS
======================================== */

function createArchiveResult(record) {

    const button = document.createElement('button');

    button.className = 'archive-result';

    const title = document.createElement('span');

    title.className = 'archive-result-title';

    title.textContent = record.type === 'scene'
        ? `${chapterCode(record.n)} — ${record.title}`
        : record.title;

    const date = document.createElement('span');

    date.className = 'archive-result-date';
    date.textContent = record.period;

    button.append(title, date);

    button.addEventListener('click', () => {

        if (record.type === 'scene') {
            openArchiveScene(record);
        } else {
            openArchiveRecord(record);
        }

    });

    return button;
}


/* ========================================
   AGRUPAMENTO POR LIVRO
======================================== */

function createArchiveBookGroup(bookId, scenes) {

    const group = document.createElement('details');

    group.className = 'archive-book-group';

    const summary = document.createElement('summary');

    summary.textContent = books[bookId].title;

    const count = document.createElement('span');

    count.className = 'archive-book-count';

    count.textContent = scenes.length === 1
        ? '1 cena encontrada'
        : `${scenes.length} cenas encontradas`;

    summary.appendChild(count);

    const container = document.createElement('div');

    container.className = 'archive-book-scenes';

    scenes.forEach(scene => {
        container.appendChild(createArchiveResult(scene));
    });

    group.append(summary, container);

    return group;
}


/* ========================================
   PESQUISA GLOBAL
======================================== */

async function searchArchives() {

    const request = ++archiveRequest;

    const query = normalizeArchiveText(
        archiveSearch.value
    );

    if (!query) {
        closeArchiveSearch();
        return;
    }

    expandArchivePanel();

    archiveResults.replaceChildren(
        createArchiveControls()
    );

    const loading = document.createElement('p');

    loading.className = 'archive-empty';
    loading.textContent = 'Consultando a Biblioteca...';

    archiveResults.appendChild(loading);

    try {

        const records = await loadArchiveRecords();

        if (request !== archiveRequest) return;

        const terms = query.split(' ');

        const results = records.filter(record =>
            terms.every(term =>
                record.searchText.includes(term)
            )
        );

        const historical = results.filter(record =>
            record.type === 'record'
        );

        const scenes = results.filter(record =>
            record.type === 'scene'
        );

        archiveResults.replaceChildren(
            createArchiveControls()
        );

        const count = document.createElement('p');

        count.className = 'archive-result-count';

        count.textContent =
            `${results.length} resultado(s) — ` +
            `${historical.length} registro(s) e ` +
            `${scenes.length} cena(s)`;

        archiveResults.appendChild(count);

        if (!results.length) {

            const empty = document.createElement('p');

            empty.className = 'archive-empty';

            empty.textContent =
                'Nenhum resultado corresponde à pesquisa.';

            archiveResults.appendChild(empty);

            return;
        }


        /* REGISTROS HISTORICOS */

        if (historical.length) {

            archiveResults.appendChild(
                createArchiveSection('Registros históricos')
            );

            historical.forEach(record => {

                archiveResults.appendChild(
                    createArchiveResult(record)
                );

            });
        }


        /* OCORRENCIAS NOS LIVROS */

        if (scenes.length) {

            archiveResults.appendChild(
                createArchiveSection('Ocorrências nos livros')
            );

            const warning = document.createElement('p');

            warning.className = 'archive-spoiler-notice';

            warning.textContent =
                'Atenção: consultar livros ou cenas posteriores ' +
                'à sua leitura pode revelar acontecimentos futuros.';

            archiveResults.appendChild(warning);

            Object.keys(books).forEach(bookId => {

                const bookScenes = scenes.filter(scene =>
                    scene.bookId === bookId
                );

                if (bookScenes.length) {

                    archiveResults.appendChild(
                        createArchiveBookGroup(
                            bookId,
                            bookScenes
                        )
                    );
                }

            });
        }

        archivePanel.scrollTop = 0;

    } catch (error) {

        if (request !== archiveRequest) return;

        console.error(error);

        archiveResults.replaceChildren(
            createArchiveControls()
        );

        const message = document.createElement('p');

        message.className = 'archive-empty';

        message.textContent =
            'Não foi possível consultar todas as fontes da Biblioteca.';

        archiveResults.appendChild(message);
    }
}


/* ========================================
   DESTAQUE DOS TERMOS PESQUISADOS
======================================== */

function highlightArchiveText(text, query) {

    const fragment = document.createDocumentFragment();

    const terms = normalizeArchiveText(query)
        .split(' ')
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);

    if (!terms.length) {

        fragment.append(document.createTextNode(text));

        return fragment;
    }

    let normalized = '';
    const positions = [];

    let offset = 0;

    for (const character of text) {

        const converted = character
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[’‘`´]/g, "'")
            .toLowerCase();

        for (const unit of converted.split('')) {

            normalized += unit;

            positions.push({
                start: offset,
                end: offset + character.length
            });
        }

        offset += character.length;
    }

    let cursor = 0;
    let originalCursor = 0;

    while (cursor < normalized.length) {

        let nextIndex = -1;
        let nextTerm = '';

        terms.forEach(term => {

            const index = normalized.indexOf(term, cursor);

            if (
                index !== -1 &&
                (nextIndex === -1 || index < nextIndex)
            ) {
                nextIndex = index;
                nextTerm = term;
            }

        });

        if (nextIndex === -1) break;

        const start = positions[nextIndex].start;

        const end = positions[
            nextIndex + nextTerm.length - 1
        ].end;

        fragment.append(
            document.createTextNode(
                text.slice(originalCursor, start)
            )
        );

        const mark = document.createElement('mark');

        mark.textContent = text.slice(start, end);

        fragment.appendChild(mark);

        originalCursor = end;
        cursor = nextIndex + nextTerm.length;
    }

    fragment.append(
        document.createTextNode(
            text.slice(originalCursor)
        )
    );

    return fragment;
}


/* ========================================
   ABERTURA DOS TRECHOS DAS CENAS
======================================== */

function openArchiveScene(record) {

    archiveRequest++;

    expandArchivePanel();

    archiveResults.replaceChildren(
        createArchiveControls(true)
    );

    const article = document.createElement('article');

    article.className = 'archive-document';

    const title = document.createElement('h3');

    title.className = 'archive-title';

    title.textContent =
        `${chapterCode(record.n)} — ${record.title}`;

    const source = document.createElement('p');

    source.className = 'archive-scene-source';

    source.textContent =
        `${books[record.bookId].title} — ${record.period}`;

    article.append(title, source);

    const query = archiveSearch.value;

    const terms = normalizeArchiveText(query)
        .split(' ')
        .filter(Boolean);

    const excerpts = record.paragraphs.filter(paragraph => {

        const normalized = normalizeArchiveText(paragraph);

        return terms.some(term =>
            normalized.includes(term)
        );

    });

    const count = document.createElement('p');

    count.className = 'archive-result-count';

    count.textContent = excerpts.length === 1
        ? '1 trecho encontrado'
        : `${excerpts.length} trechos encontrados`;

    article.appendChild(count);

    if (!excerpts.length) {

        const message = document.createElement('p');

        message.className = 'archive-empty';

        message.textContent =
            'O termo pesquisado aparece no título ou no período da cena.';

        article.appendChild(message);
    }

    excerpts.forEach((paragraph, index) => {

        const excerpt = document.createElement('div');

        excerpt.className = 'archive-excerpt';

        const label = document.createElement('span');

        label.className = 'archive-excerpt-label';

        label.textContent = `Trecho ${index + 1}`;

        const text = document.createElement('p');

        text.style.whiteSpace = 'pre-line';

        text.appendChild(
            highlightArchiveText(paragraph, query)
        );

        excerpt.append(label, text);

        article.appendChild(excerpt);

    });

    archiveResults.appendChild(article);

    archivePanel.scrollTop = 0;
}


/* ========================================
   ABERTURA DOS REGISTROS HISTORICOS
======================================== */

function openArchiveRecord(record) {

    archiveRequest++;

    expandArchivePanel();

    archiveResults.replaceChildren(
        createArchiveControls(true)
    );

    const article = document.createElement('article');

    article.className = 'archive-document';

    const title = document.createElement('h3');

    title.className = 'archive-title';
    title.textContent = record.title;

    article.appendChild(title);

    const content = document.createElement('div');

    content.innerHTML = record.html;

    const walker = document.createTreeWalker(
        content,
        NodeFilter.SHOW_TEXT
    );

    const textNodes = [];

    while (walker.nextNode()) {
        textNodes.push(walker.currentNode);
    }

    textNodes.forEach(node => {

        if (!node.textContent.trim()) return;

        node.replaceWith(
            highlightArchiveText(
                node.textContent,
                archiveSearch.value
            )
        );

    });

    article.appendChild(content);

    archiveResults.appendChild(article);

    archivePanel.scrollTop = 0;
}


/* ========================================
   EVENTOS DOS ARQUIVOS
======================================== */

archiveSearch.addEventListener('input', searchArchives);

archiveSearch.addEventListener('keydown', event => {

    if (event.key === 'Escape') {
        closeArchiveSearch();
    }

});
/* ========================================
   MAPAS DE KORYM
======================================== */

const mapsToggle = document.getElementById('maps-toggle');
const mapsOptions = document.getElementById('maps-options');
const mapViewer = document.getElementById('map-viewer');

const korymMaps = {

    caos: {
        title: 'Era do Caos',
        file: 'assets/mapa-era-do-caos.webp'
    },

    fundacao: {
        title: '1 a 135 FK',
        file: 'assets/mapa-1-fk.webp'
    },

    atual: {
        title: '136 a 180 FK',
        file: 'assets/mapa-136-fk.webp'
    }

};


/* ABRIR E FECHAR MENU */

mapsToggle.addEventListener('click', () => {

    const opening = mapsOptions.hidden;

    mapsOptions.hidden = !opening;

    mapsToggle.setAttribute(
        'aria-expanded',
        String(opening)
    );

    if (!opening) {
        closeKorymMap();
    }

});


/* SELECIONAR MAPA */

mapsOptions.querySelectorAll('[data-map]').forEach(button => {

    button.addEventListener('click', () => {

        openKorymMap(button.dataset.map);

    });

});


/* EXIBIR MAPA NO PAINEL */

function openKorymMap(mapId) {

    const map = korymMaps[mapId];

    if (!map) return;

    closeArchiveSearch();

    expandArchivePanel();

    mapsOptions.querySelectorAll('[data-map]').forEach(button => {

        button.classList.toggle(
            'active',
            button.dataset.map === mapId
        );

    });

    mapViewer.hidden = false;
    mapViewer.replaceChildren();

    const title = document.createElement('h3');

    title.textContent = map.title;

    const image = document.createElement('img');

    image.src = map.file;
    image.alt = `Mapa de Korym — ${map.title}`;
    image.tabIndex = 0;

    image.addEventListener('click', () => {
        enlargeKorymMap(map);
    });

    image.addEventListener('keydown', event => {

        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            enlargeKorymMap(map);
        }

    });

    const caption = document.createElement('p');

    caption.className = 'map-caption';
    caption.textContent = 'Clique no mapa para ampliar.';

    const controls = document.createElement('div');

    controls.className = 'archive-controls';

    const close = document.createElement('button');

    close.textContent = 'Fechar mapa ×';

    close.addEventListener('click', closeKorymMap);

    controls.appendChild(close);

    mapViewer.append(title, image, caption, controls);

}


/* FECHAR MAPA */

function closeKorymMap() {

    mapViewer.hidden = true;
    mapViewer.replaceChildren();

    mapsOptions.querySelectorAll('[data-map]').forEach(button => {

        button.classList.remove('active');

    });

    if (!archiveSearch.value.trim()) {

        archiveWorkspace.classList.remove('archive-mode');

    }

}


/* AMPLIAR MAPA EM TELA CHEIA */

function enlargeKorymMap(map) {

    const previousFocus = document.activeElement;

    const overlay = document.createElement('div');

    overlay.className = 'map-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', map.title);

    const image = document.createElement('img');

    image.src = map.file;
    image.alt = `Mapa de Korym — ${map.title}`;

    const close = document.createElement('button');

    close.className = 'map-overlay-close';
    close.textContent = 'Fechar ×';

    function closeOverlay() {

        overlay.remove();

        document.removeEventListener(
            'keydown',
            handleEscape
        );

        previousFocus?.focus();

    }

    function handleEscape(event) {

        if (event.key === 'Escape') {
            closeOverlay();
        }

        if (event.key === 'Tab') {
            event.preventDefault();
            close.focus();
        }

    }

    close.addEventListener('click', closeOverlay);

    overlay.addEventListener('click', event => {

        if (event.target === overlay) {
            closeOverlay();
        }

    });

    document.addEventListener(
        'keydown',
        handleEscape
    );

    overlay.append(image, close);

    document.body.appendChild(overlay);

    close.focus();

}


/* INTEGRACAO COM A BUSCA DOS ARQUIVOS */

archiveSearch.addEventListener('input', () => {

    if (archiveSearch.value.trim()) {

        closeKorymMap();

        mapsOptions.hidden = true;

        mapsToggle.setAttribute(
            'aria-expanded',
            'false'
        );

    }

});
/* ========================================
   NAVEGACAO MOBILE
======================================== */

const mobileNav = document.getElementById('mobile-nav');

const mobileBooksToggle =
    document.getElementById('mobile-books-toggle');

const mobileContextToggle =
    document.getElementById('mobile-context-toggle');

const mobileBackdrop =
    document.getElementById('mobile-backdrop');

const mobileWorkspace =
    document.getElementById('workspace');

const mobileMedia =
    window.matchMedia('(max-width: 900px)');

let activeMobilePanel = null;


/* FECHAR PAINEIS */

function closeMobilePanels() {

    activeMobilePanel = null;

    mobileWorkspace.classList.remove(
        'mobile-books-open',
        'mobile-context-open'
    );

    mobileBooksToggle.setAttribute(
        'aria-expanded',
        'false'
    );

    mobileContextToggle.setAttribute(
        'aria-expanded',
        'false'
    );

    mobileBackdrop.hidden = true;

}


/* ABRIR PAINEL */

function openMobilePanel(panel) {

    if (!mobileMedia.matches) return;

    if (activeMobilePanel === panel) {

        closeMobilePanels();

        return;

    }

    closeMobilePanels();

    activeMobilePanel = panel;

    mobileWorkspace.classList.add(
        `mobile-${panel}-open`
    );

    const button = panel === 'books'
        ? mobileBooksToggle
        : mobileContextToggle;

    button.setAttribute(
        'aria-expanded',
        'true'
    );

    mobileBackdrop.hidden = false;

}


/* BOTOES DE NAVEGACAO */

mobileBooksToggle.addEventListener('click', () => {

    openMobilePanel('books');

});

mobileContextToggle.addEventListener('click', () => {

    openMobilePanel('context');

});


/* FECHAR AO TOCAR FORA */

mobileBackdrop.addEventListener(
    'click',
    closeMobilePanels
);


/* FECHAR AO SELECIONAR UM LIVRO */

document.querySelectorAll('#books [data-book]')
    .forEach(book => {

        book.addEventListener('click', () => {

            if (mobileMedia.matches) {

                closeMobilePanels();

            }

        });

    });


/* FECHAR COM ESC */

document.addEventListener('keydown', event => {

    if (
        event.key === 'Escape' &&
        activeMobilePanel &&
        !document.querySelector('.map-overlay')
    ) {

        closeMobilePanels();

    }

});


/* ALTERNANCIA ENTRE DESKTOP E MOBILE */

function syncMobileLayout() {

    closeMobilePanels();

    mobileNav.hidden = !mobileMedia.matches;

}

mobileMedia.addEventListener(
    'change',
    syncMobileLayout
);

syncMobileLayout();