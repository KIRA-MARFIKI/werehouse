import { useRef, useState, useEffect, useCallback } from 'react';

const SIGNATURE_STROKE = '#FF7A00';

export default function SignaturePad({ initialValue = null, onChange }) {
  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const dataUrlRef = useRef(initialValue);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasData, setHasData] = useState(Boolean(initialValue));

  const drawDataUrlToCanvas = useCallback((canvas, src) => {
    if (!canvas || !src) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      ctx.drawImage(img, 0, 0, rect.width, rect.height);
    };
    img.src = src;
  }, []);

  const setupCanvas = useCallback((preserveSrc = null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = SIGNATURE_STROKE;

    const srcToRestore = preserveSrc ?? dataUrlRef.current;
    if (srcToRestore) {
      drawDataUrlToCanvas(canvas, srcToRestore);
    }
  }, [drawDataUrlToCanvas]);

  useEffect(() => {
    setupCanvas(initialValue);

    const handleResize = () => {
      setupCanvas(dataUrlRef.current);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [initialValue, setupCanvas]);

  function getPos(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  function startDraw(e) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = SIGNATURE_STROKE;

    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    drawingRef.current = true;
    setIsDrawing(true);
  }

  function draw(e) {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pos = getPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  }

  function stopDraw() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setIsDrawing(false);
    setHasData(true);
    const dataUrl = canvasRef.current?.toDataURL('image/png') || null;
    dataUrlRef.current = dataUrl;
    if (onChange) onChange(dataUrl);
  }

  function clear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    dataUrlRef.current = null;
    setHasData(false);
    if (onChange) onChange(null);
  }

  return (
    <div className="sig-pad-wrap">
      <canvas
        ref={canvasRef}
        className={`sig-canvas${isDrawing ? ' active' : ''}`}
        onPointerDown={startDraw}
        onPointerMove={draw}
        onPointerUp={stopDraw}
        onPointerLeave={stopDraw}
        onPointerCancel={stopDraw}
      />
      {!hasData && (
        <div className="sig-placeholder">
          <span>Tanda tangan di sini</span>
        </div>
      )}
      {hasData && (
        <button className="sig-clear-btn" onClick={clear} type="button">
          Bersihkan
        </button>
      )}
    </div>
  );
}
