/** The AstrologyBird constellation bird (logo geometry), moon as its eye. */
export default function BirdMark({ className = '' }: { className?: string }) {
  const stars: [number, number, number][] = [
    [1406, 328, 17.5], [1299.4, 400.9, 17], [1206, 404, 15.6], [819.7, 422.7, 24.6], [1140, 437, 17], [373.6, 502.6, 35.8],
    [1140, 505, 17], [932.1, 513, 24.9], [1058.3, 541.6, 35.9], [1269.6, 586.7, 26.3], [1206.9, 735.8, 36.1], [966.4, 747, 35.9], [772.5, 1021.5, 35.8],
  ];
  return (
    <svg className={`bird-mark ${className}`} viewBox="320 280 1140 800" role="img" aria-label="The Bird">
      <defs>
        <filter id="bmglow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <polyline points="373.6,502.6 819.7,422.7 932.1,513.0 1058.3,541.6 1140.0,505.0 1140.0,437.0 1206.0,404.0 1299.4,400.9 1269.6,586.7 1206.9,735.8 772.5,1021.5 966.4,747.0 373.6,502.6"
        fill="none" stroke="#F0D38A" strokeOpacity="0.6" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <g filter="url(#bmglow)">
        {stars.map(([x, y, r], i) => <circle key={i} className="bird-star" style={{ animationDelay: `${(i * 0.37) % 3}s` }} cx={x} cy={y} r={r} fill="#F0D38A" />)}
      </g>
      <path d="M1214.8,484.8C1220.6,480.9 1224.5,472.7 1223.7,465.9C1222.7,458.1 1217.0,450.6 1210.3,448.6L1208.2,447.9L1210.2,453.2C1215.2,466.5 1205.0,481.0 1190.7,481.0C1188.1,481.0 1187.9,481.2 1189.1,482.7C1194.0,488.5 1207.5,489.6 1214.8,484.8Z" fill="#F0D38A" />
    </svg>
  );
}
