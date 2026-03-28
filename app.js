// app.js
const pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

let pdfDoc = null;
let currentMode = 'select';
const fabricCanvases = [];
let isDrawingLine = false;
let lineObj = null;


// 1. PDF 파일 로드 및 렌더링 엔진
document.getElementById('file-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
        const reader = new FileReader();
        reader.onload = async function() {
            const typedarray = new Uint8Array(this.result);
            pdfDoc = await pdfjsLib.getDocument(typedarray).promise;
            renderAllPages();
        };
        reader.readAsArrayBuffer(file);
    } catch (err) {
        console.error("PDF 로딩 중 에러 발생:", err);
        alert("파일을 불러오는 데 실패했습니다.");
    }
});

// 2. 페이지별 Canvas 생성 및 인터랙션 레이어 초기화
async function renderAllPages() {
    const container = document.getElementById('pdf-container');
    container.innerHTML = '';
    fabricCanvases.length = 0;

    for (let i = 1; i <= pdfDoc.numPages; i++) {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 1.5 });

        // Wrapper 생성
        const wrapper = document.createElement('div');
        wrapper.className = 'page-wrapper';
        wrapper.style.width = `${viewport.width}px`;
        wrapper.style.height = `${viewport.height}px`;
        container.appendChild(wrapper);

        // PDF 렌더링용 Canvas
        const pdfCanvas = document.createElement('canvas');
        wrapper.appendChild(pdfCanvas);
        const context = pdfCanvas.getContext('2d');
        pdfCanvas.height = viewport.height;
        pdfCanvas.width = viewport.width;

        await page.render({ canvasContext: context, viewport: viewport }).promise;

        // 주석용 Fabric.js Canvas 레이어
        const annotationCanvas = document.createElement('canvas');
        annotationCanvas.id = `anno-${i}`;
        wrapper.appendChild(annotationCanvas);

        const fCanvas = new fabric.Canvas(annotationCanvas, {
            width: viewport.width,
            height: viewport.height,
            isDrawingMode: false
        });
        fabricCanvases.push(fCanvas);
    }
    setMode('select');
}

// 3. 모드 전환 로직 (형광펜, 텍스트)
function setMode(mode) {
    currentMode = mode;
    
    // UI 상태 업데이트
    document.querySelectorAll('#toolbar button').forEach(btn => btn.classList.remove('active'));
    
    fabricCanvases.forEach(canvas => {
        canvas.isDrawingMode = false;
        canvas.selection = false;

        if (mode === 'highlight') {
            canvas.isDrawingMode = true;
            canvas.freeDrawingBrush = new fabric.PencilBrush(canvas);
            canvas.freeDrawingBrush.width = 20;
            canvas.freeDrawingBrush.color = 'rgba(255, 255, 0, 0.4)'; // 반투명 노란색
            document.getElementById('btn-highlighter').classList.add('active');
        } else if (mode === 'text') {
            canvas.defaultCursor = 'text';
            canvas.once('mouse:down', (opt) => {
                if(currentMode !== 'text') return;
                const text = new fabric.IText('메모를 입력하세요', {
                    left: opt.pointer.x,
                    top: opt.pointer.y,
                    fontSize: 18,
                    fill: '#ff0000'
                });
                canvas.add(text);
                setMode('select'); // 입력 후 선택 모드로 복귀
            });
            document.getElementById('btn-text').classList.add('active');
        } else {
            canvas.selection = true;
            canvas.defaultCursor = 'default';
            document.getElementById('btn-select').classList.add('active');
        }
    });
}

// 4. 데이터 내보내기 (보안 및 확장성 고려)
function downloadJSON() {
    const data = fabricCanvases.map(c => c.toJSON());
    const blob = new Blob([JSON.stringify(data)], {type : 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'annotations.json';
    a.click();
}