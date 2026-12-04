import katex from '../katex/katex.mjs';

import { splitMath } from './math-text.mjs';
import { NODE_STYLE } from './core.mjs';

const escapeHtml = (text)=>text.replace(/[&<>"']/g, (char)=>({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
let fontsReady = false;
export async function initializeMathFonts() {
    await Promise.allSettled([
        ...document.fonts
    ].filter((face)=>face.family.startsWith('KaTeX_')).map((face)=>face.load()));
    fontsReady = true;
}
let probe;
function measurementElement(font) {
    if (!probe?.isConnected) {
        const host = document.createElement('div');
        host.className = 'text-measure-host';
        host.setAttribute('aria-hidden', 'true');
        probe = document.createElement('span');
        probe.className = 'formatted-text';
        host.append(probe);
        document.body.append(host);
    }
    probe.style.fontFamily = font;
    return probe;
}
export function withFormattedText(measure, font) {
    const sources = new Map();
    const layouts = new Map();
    function parse(text) {
        if (sources.has(text)) return sources.get(text);
        let hasMath = false;
        const parts = splitMath(text).map((part)=>{
            if (part.kind === 'math') {
                try {
                    const html = katex.renderToString(part.tex, {
                        displayMode: part.display,
                        output: 'htmlAndMathml',
                        throwOnError: true,
                        trust: ()=>{
                            throw new Error('External or HTML commands are not supported.');
                        },
                        strict: 'ignore',
                        maxExpand: 1000,
                        maxSize: 20
                    });
                    const element = measurementElement(font);
                    element.style.width = 'max-content';
                    element.innerHTML = html;
                    const minimumWidth = Math.max(0, ...[
                        ...element.querySelectorAll('.katex-html > .base')
                    ].map((base)=>base.getBoundingClientRect().width));
                    hasMath = true;
                    return {
                        html,
                        display: !!part.display,
                        minimumWidth
                    };
                } catch  {}
            }
            return escapeHtml(part.source);
        });
        if (sources.size >= 256) {
            sources.clear();
            layouts.clear();
        }
        const result = hasMath ? parts : null;
        sources.set(text, result);
        return result;
    }
    measure.formatted = (text, width)=>{
        if (!fontsReady) return null;
        const parts = parse(text);
        if (!parts) return null;
        const key = `${width ?? 'natural'}:${text}`;
        const cached = layouts.get(key);
        if (cached) return cached;
        const html = parts.map((part, index)=>{
            if (typeof part === 'string') {
                const previous = parts[index - 1], next = parts[index + 1];
                if (previous && typeof previous !== 'string' && previous.display) part = part.replace(/^\r?\n/, '');
                if (next && typeof next !== 'string' && next.display) part = part.replace(/\r?\n$/, '');
                return part;
            }
            const fontSize = NODE_STYLE.fontSize * Math.min(1, width === undefined ? 1 : Math.max(1, width - 1) / Math.max(1, part.minimumWidth));
            return `<span class="math-formula${part.display ? ' math-display' : ''}" style="font-size:${fontSize}px">${part.html}</span>`;
        }).join('');
        const element = measurementElement(font);
        element.style.width = width === undefined ? 'max-content' : `${width}px`;
        element.innerHTML = html;
        const bounds = element.getBoundingClientRect();
        const minimumWidth = Math.ceil(Math.max(0, ...parts.map((part)=>typeof part === 'string' ? 0 : part.minimumWidth)));
        const result = {
            html,
            width: Math.ceil(bounds.width),
            height: Math.max(NODE_STYLE.lineHeight, Math.ceil(bounds.height)),
            minimumWidth
        };
        if (layouts.size >= 1024) layouts.clear();
        layouts.set(key, result);
        return result;
    };
    return measure;
}
