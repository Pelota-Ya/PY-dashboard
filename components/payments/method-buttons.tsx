import { Banknote, Send } from 'lucide-react';
import { Button } from '@/components/ui-pasto';
import { METHOD_LABEL } from '@/lib/payments';
import type { PaymentMethod } from '@/lib/types/panel';

/** Los dos botones que anotan el pago: elegir el medio es confirmar. */
export function MethodButtons({ disabled, onPay }: { disabled: boolean; onPay: (method: PaymentMethod) => void }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <Button className="px-2" disabled={disabled} onClick={() => onPay('cash')}>
        <Banknote aria-hidden /> {METHOD_LABEL.cash}
      </Button>
      <Button className="px-2" disabled={disabled} onClick={() => onPay('transfer')}>
        <Send aria-hidden /> {METHOD_LABEL.transfer}
      </Button>
    </div>
  );
}
