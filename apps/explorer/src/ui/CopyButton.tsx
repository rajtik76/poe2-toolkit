import { Button } from '@headlessui/react';
import { useState } from 'react';

/** Copies a text to the clipboard and says so until it loses the focus; Headless UI's Button. */
export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    void navigator.clipboard.writeText(text).then(() => setCopied(true));
  };

  return (
    <Button className="ui-copy" onClick={copy} onBlur={() => setCopied(false)}>
      {copied ? 'Copied' : 'Copy'}
    </Button>
  );
}
