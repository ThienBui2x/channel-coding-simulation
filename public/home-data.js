import { dataCache } from './home-config.js'
import { getPlotData } from './home-plot.js'

export function updateCacheData() {
    const dataCacheSelect = document.getElementById('data-select');
    // Select Keys before the Dropdown rebuilds 
    const dataCacheKeys = Array.from(dataCacheSelect.selectedOptions).map(opt => opt.value);
    // rebuild dropdown from cache
    dataCacheSelect.innerHTML = "";

    // Update the available data list if needed
    Object.keys(dataCache).forEach(key => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = key;
        dataCacheSelect.appendChild(opt);
    });

    return dataCacheKeys;
}

export function exportCacheDataToCSV() {
    const dataCacheSelect = document.getElementById('data-select');
    const dataCacheKeys = Array.from(dataCacheSelect.selectedOptions).map(opt => opt.value);
    const datasets = getSelectedCacheData(dataCacheKeys);
    const csvHandler = buildCSV(datasets);

    return csvHandler;
}

function getSelectedCacheData (dataCacheKeys) {
    const datasets = [];
    // Add selected cached Data to traces (if available)
    const ERR_KEYS = ["bitErr", "wordErr"];
    if(dataCacheKeys.length != 0) {
        dataCacheKeys.forEach(key => {
            for (const errKey of ERR_KEYS) {
                const p_err = dataCache[key][errKey];

                if (p_err.value == null) return 0;

                const {x, y} = getPlotData(p_err.value);
                datasets.push({ name: p_err.name, x, y });
            }
        });        
    }
    return datasets;    
}

function buildCSV(datasets) {
    const maxLen = Math.max(...datasets.map(d => d.x.length));

    // header
    const header = datasets
        .map(d => [`x_${d.name}`, `y_${d.name}`])
        .flat()
        .join(",");

    const rows = [header];

    for (let i = 0; i < maxLen; i++) {
        const row = datasets.map(d => {
            return [
                d.x[i] ?? "",
                d.y[i] ?? ""
            ];
        }).flat();

        rows.push(row.join(","));
    }

    return rows.join("\n");
}

export function exportCacheDataToPGF() {
    const dataCacheSelect = document.getElementById('data-select');
    const dataCacheKeys = Array.from(dataCacheSelect.selectedOptions).map(opt => opt.value);
    const datasets = getSelectedCacheData(dataCacheKeys);
    const texHandler = buildPgfTex(datasets);  

    return texHandler;
}

function buildPgfTex(datasets) {

    const plots = datasets.map(ds => {

        const coordinates = ds.x
            .map((xVal, i) => `(${xVal}, ${ds.y[i]})`)
            .join('\n');

        return `
\\addplot[
    thick
]
coordinates {
${coordinates}
};

\\addlegendentry{${escapeLatex(ds.name)}}
`;
    }).join('\n');

    return `
\\pgfplotsset{compat=1.18}

\\begin{tikzpicture}

\\begin{axis}[
    xlabel={$x$},
    ylabel={$y$},
    ymode=log,
    grid=major,
    legend pos=north west
]

${plots}

\\end{axis}

\\end{tikzpicture}
`;
}

function escapeLatex(str) {
    return str
        .replace(/\\/g, '\\textbackslash ')
        .replace(/&/g, '\\&')
        .replace(/%/g, '\\%')
        .replace(/\$/g, '\\$')
        .replace(/#/g, '\\#')
        .replace(/_/g, '\\_')
        .replace(/{/g, '\\{')
        .replace(/}/g, '\\}')
        .replace(/~/g, '\\textasciitilde ')
        .replace(/\^/g, '\\textasciicircum ');
}