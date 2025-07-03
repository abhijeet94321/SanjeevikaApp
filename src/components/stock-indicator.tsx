import { Badge } from "@/components/ui/badge";

type StockIndicatorProps = {
  stock: number;
};

export function StockIndicator({ stock }: StockIndicatorProps) {
  let text = "Sufficient";
  let className = "bg-green-500 hover:bg-green-500/80 text-primary-foreground";

  if (stock < 10) {
    text = "Low";
    className = "bg-red-500 hover:bg-red-500/80 text-destructive-foreground";
  } else if (stock < 50) {
    text = "Medium";
    className = "bg-yellow-500 hover:bg-yellow-500/80 text-accent-foreground";
  }

  return <Badge className={className}>{text}</Badge>;
}
