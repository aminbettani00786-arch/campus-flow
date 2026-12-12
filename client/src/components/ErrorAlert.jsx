import Alert from './Alert.jsx';

export default function ErrorAlert({ message, onRetry, className = '' }) {
  if (!message) return null;

  return <Alert variant="error" message={message} onRetry={onRetry} className={className} />;
}
