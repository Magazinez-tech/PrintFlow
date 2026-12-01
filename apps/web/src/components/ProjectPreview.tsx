import { cmToPx, formatCm, type LocalProject } from '@printflow/shared';
import { Layers } from 'lucide-react';
export function ProjectPreview({project}: {project: LocalProject}) {
  const width = cmToPx(project.width), height = cmToPx(project.height);
  if (!project.document.elements.length) return <div className="blank-preview"><Layers size={32}/><span>{formatCm(project.width)} × {formatCm(project.height)} ซม.</span></div>;
  return <svg className="project-preview" role="img" aria-label={`ตัวอย่าง ${project.name}`} viewBox={`0 0 ${width} ${height}`}>
    <rect width={width} height={height} fill={project.document.background}/>
    {project.document.elements.map(el => <g key={el.id} transform={`translate(${el.x} ${el.y}) rotate(${el.angle}) scale(${el.scaleX} ${el.scaleY})`} fill={el.fill}>
      {el.kind === 'rect' ? <rect width={el.width} height={el.height}/> : el.kind === 'circle' ? <ellipse cx={el.width/2} cy={el.height/2} rx={el.width/2} ry={el.height/2}/> : <text fontSize={el.fontSize} fontFamily="Arial, sans-serif" dominantBaseline="hanging">{(el.text || '').split('\n').map((line, i) => <tspan x="0" dy={i ? '1.16em' : '0'} key={i}>{line}</tspan>)}</text>}
    </g>)}
  </svg>;
}
