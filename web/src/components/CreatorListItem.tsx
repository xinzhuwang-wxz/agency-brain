import { Link } from "react-router-dom";
import { TrendingUp, TrendingDown } from "lucide-react";
import {
  type LeaderboardItem,
  formatFollowers,
  sourceBadge,
  tierClass,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export function CreatorListItem({
  item,
  showDelta = true,
}: {
  item: LeaderboardItem;
  showDelta?: boolean;
}) {
  const delta = item.delta_7d ?? 0;
  const deltaPositive = delta > 0;
  const deltaSign = deltaPositive ? "+" : "";

  return (
    <Link
      to={`/creators/${item.creator_id}`}
      className="flex items-center gap-3 rounded-lg border bg-card p-3 hover:bg-accent transition-colors group"
    >
      <div
        className={cn(
          "h-10 w-10 rounded-md flex items-center justify-center text-xs font-semibold",
          tierClass(item.tier),
          item.tier === "red"
            ? "glow-red"
            : item.tier === "yellow"
              ? "glow-yellow"
              : "glow-green",
        )}
        title={`risk score ${item.score.toFixed(2)}`}
      >
        {item.score.toFixed(2)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">{item.handle}</span>
          <span className="text-[10px] text-muted-foreground border rounded px-1.5 py-0.5">
            {sourceBadge(item.source)}
          </span>
        </div>
        <div className="text-xs text-muted-foreground flex items-center gap-2">
          <span>{item.category ?? "未分类"}</span>
          <span>·</span>
          <span>{formatFollowers(item.followers)}</span>
          {showDelta && delta !== 0 && (
            <>
              <span>·</span>
              <span
                className={cn(
                  "inline-flex items-center gap-0.5",
                  deltaPositive ? "text-emerald-600" : "text-red-600",
                )}
              >
                {deltaPositive ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {deltaSign}
                {formatFollowers(Math.abs(delta))}/周
              </span>
            </>
          )}
        </div>
      </div>
      <span className="text-muted-foreground text-xs opacity-0 group-hover:opacity-100">
        →
      </span>
    </Link>
  );
}
