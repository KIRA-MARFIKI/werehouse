export default function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div key={toast.key} className={`toast ${toast.type === 'error' ? 'error' : ''}`}>
        {toast.msg}
      </div>
    </div>
  );
}
