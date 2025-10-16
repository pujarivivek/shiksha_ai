'use client';

import React, { useRef, useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './ui/button';
import { Eraser } from 'lucide-react';

interface HandwritingCanvasProps {
  onDrawingChange: (isEmpty: boolean) => void;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  className?: string;
  width?: number;
  height?: number;
}

export function HandwritingCanvas({
  onDrawingChange,
  canvasRef,
  className,
  width = 700,
  height = 250,
}: HandwritingCanvasProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scale = window.devicePixelRatio || 1;
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const context = canvas.getContext('2d');
    if (!context) return;

    context.scale(scale, scale);
    context.lineCap = 'round';
    context.strokeStyle = '#2c3e50';
    context.lineWidth = 12; // Made pen thicker
    contextRef.current = context;
  }, [width, height]);

  const getCoordinates = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { offsetX: 0, offsetY: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    };
  };

  const startDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const { offsetX, offsetY } = getCoordinates(event);
    contextRef.current?.beginPath();
    contextRef.current?.moveTo(offsetX, offsetY);
    setIsDrawing(true);
  };

  const finishDrawing = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    contextRef.current?.closePath();
    setIsDrawing(false);
    onDrawingChange(false);
  };

  const draw = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    if (!isDrawing) return;
    const { offsetX, offsetY } = getCoordinates(event);
    contextRef.current?.lineTo(offsetX, offsetY);
    contextRef.current?.stroke();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const context = contextRef.current;
    if (canvas && context) {
      const scale = window.devicePixelRatio || 1;
      context.clearRect(
        0,
        0,
        canvas.width / scale,
        canvas.height / scale
      );
      onDrawingChange(true);
    }
  };

  return (
    <div className={cn('relative', className)}>
      <canvas
        ref={canvasRef}
        onPointerDown={startDrawing}
        onPointerUp={finishDrawing}
        onPointerOut={finishDrawing}
        onPointerMove={draw}
        className="touch-none cursor-crosshair rounded-lg border-4 border-dashed border-gray-300 bg-white shadow-inner"
      />
      <Button
        variant="outline"
        size="icon"
        onClick={clearCanvas}
        className="absolute right-4 top-4 h-12 w-12 rounded-full bg-white/80 hover:bg-white"
        aria-label="Clear canvas"
      >
        <Eraser className="h-6 w-6" />
      </Button>
    </div>
  );
}
