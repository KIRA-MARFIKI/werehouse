export default function BrandWordmark({ className = '' }) {
  return (
    <span className={`brand-wordmark${className ? ` ${className}` : ''}`}>
      <span className="brand-were">Were</span>
      <span className="brand-house">house</span>
      {' '}
      <span className="brand-system">System</span>
    </span>
  );
}
