import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../utils/whatsapp';

interface WhatsAppButtonProps {
  phone?: string;
  label?: string;
  message?: string;
  compact?: boolean;
}

export function WhatsAppButton({ phone, label, message, compact = false }: WhatsAppButtonProps) {
  const url = buildWhatsAppUrl(phone, message);
  if (!url) {
    return <span className="text-xs text-slate-400">-</span>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-[#0D7A5F] hover:text-[#0A5A45] hover:underline font-medium transition-colors whitespace-nowrap shrink-0 ${
        compact ? 'text-xs' : 'text-[13px]'
      }`}
      title={`Chat WhatsApp: ${phone}`}
    >
      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
      <span className="tabular-nums">{label || phone}</span>
    </a>
  );
}
