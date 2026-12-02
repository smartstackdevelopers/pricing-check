import { Rocket } from 'lucide-react';
import { Button, Modal } from '@/components/ui';

export function UpgradeModal({ open, onClose, message }: { open: boolean; onClose: () => void; message?: string }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={<span className="flex items-center gap-2"><Rocket className="h-5 w-5 text-primary-600" /> Plan limit reached</span>}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Not now</Button>
          <Button to="/app/billing/plans">See plans</Button>
        </>
      }
    >
      <p className="text-slate-600">{message ?? 'You have reached the limit of your current plan.'}</p>
      <p className="mt-3 text-sm text-slate-500">Upgrade to monitor more products and competitor URLs. Upgrades apply immediately and are prorated.</p>
    </Modal>
  );
}
