import React from 'react';
import type { KeyTemplate } from '../constants/keyTemplates';

interface KeyTemplatePreviewProps {
  template: KeyTemplate;
}

const KeyTemplatePreview: React.FC<KeyTemplatePreviewProps> = ({ template }) => {
  const boxW = 28;
  const boxH = 20;
  const pad = 2;

  if (template.isLED || template.isEncoder) {
    const r = template.isLED ? 4 : 7;
    return (
      <svg className="key-template-preview" width={boxW} height={boxH} viewBox={`0 0 ${boxW} ${boxH}`} aria-hidden="true">
        <circle cx={boxW / 2} cy={boxH / 2} r={r} fill="none" stroke="currentColor" strokeWidth="1.5" />
        {template.isEncoder && (
          <line x1={boxW / 2} y1={boxH / 2} x2={boxW / 2} y2={boxH / 2 - r + 2} stroke="currentColor" strokeWidth="1.5" />
        )}
      </svg>
    );
  }

  if (template.isLabel) {
    return (
      <svg className="key-template-preview" width={boxW} height={boxH} viewBox={`0 0 ${boxW} ${boxH}`} aria-hidden="true">
        <text x={boxW / 2} y={14} textAnchor="middle" fontSize="9" fontWeight="600" fill="currentColor">
          {template.label || 'R1'}
        </text>
      </svg>
    );
  }

  const minX = Math.min(0, template.x2 ?? 0);
  const minY = Math.min(0, template.y2 ?? 0);
  const maxX = Math.max(template.width, (template.x2 ?? 0) + (template.width2 ?? template.width));
  const maxY = Math.max(template.height, (template.y2 ?? 0) + (template.height2 ?? template.height));

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((boxW - pad * 2) / spanX, (boxH - pad * 2) / spanY);

  const drawW = spanX * scale;
  const drawH = spanY * scale;
  const offX = (boxW - drawW) / 2 - minX * scale;
  const offY = (boxH - drawH) / 2 - minY * scale;

  const r1 = {
    x: offX,
    y: offY,
    w: template.width * scale,
    h: template.height * scale,
  };

  const hasSecondary = template.width2 !== undefined && template.height2 !== undefined;
  const r2 = hasSecondary
    ? {
        x: offX + (template.x2 ?? 0) * scale,
        y: offY + (template.y2 ?? 0) * scale,
        w: (template.width2 ?? template.width) * scale,
        h: (template.height2 ?? template.height) * scale,
      }
    : null;

  return (
    <svg className="key-template-preview" width={boxW} height={boxH} viewBox={`0 0 ${boxW} ${boxH}`} aria-hidden="true">
      <rect x={r1.x} y={r1.y} width={Math.max(2, r1.w)} height={Math.max(2, r1.h)} rx="2" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.2" />
      {r2 && (
        <rect x={r2.x} y={r2.y} width={Math.max(2, r2.w)} height={Math.max(2, r2.h)} rx="2" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.2" />
      )}
      {(template.stepped || template.steppedCenter) && (
        <line
          x1={r1.x + r1.w * 0.65}
          y1={r1.y + 1}
          x2={r1.x + r1.w * 0.65}
          y2={r1.y + r1.h - 1}
          stroke="currentColor"
          strokeWidth="1.2"
          strokeDasharray="2 1"
        />
      )}
    </svg>
  );
};

export default KeyTemplatePreview;
