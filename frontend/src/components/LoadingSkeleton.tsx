// ============================================================
// LoadingSkeleton — Skeleton loading untuk cards
// ============================================================

import clsx from 'clsx';

interface LoadingSkeletonProps {
  className?: string;
  variant?: 'card' | 'list' | 'fullpage' | 'inline';
  count?: number;
}

function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      className={clsx(
        'animate-pulse bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 rounded-xl',
        className
      )}
    />
  );
}

function CardSkeleton() {
  return (
    <div className="card animate-fade-in">
      <div className="flex gap-3 items-start">
        <SkeletonBlock className="w-16 h-16 rounded-xl flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="h-3 w-1/2" />
          <SkeletonBlock className="h-3 w-1/3" />
        </div>
      </div>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-2 animate-fade-in">
      <SkeletonBlock className="h-5 w-32 mb-3" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3 items-center py-3 border-b border-gray-100">
          <SkeletonBlock className="w-10 h-10 rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <SkeletonBlock className="h-3.5 w-2/3" />
            <SkeletonBlock className="h-3 w-1/3" />
          </div>
          <SkeletonBlock className="h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function FullPageSkeleton() {
  return (
    <div className="min-h-screen bg-coral-bg flex items-center justify-center">
      <div className="text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-coral-primary/10 animate-pulse flex items-center justify-center">
          <div className="w-8 h-8 rounded-full bg-coral-primary/30 animate-pulse" />
        </div>
        <SkeletonBlock className="h-4 w-32 mx-auto" />
        <SkeletonBlock className="h-3 w-24 mx-auto" />
      </div>
    </div>
  );
}

export default function LoadingSkeleton({ className, variant = 'card', count = 3 }: LoadingSkeletonProps) {
  if (variant === 'fullpage') return <FullPageSkeleton />;
  if (variant === 'list') return <ListSkeleton />;
  if (variant === 'inline') return <SkeletonBlock className={clsx('h-4 w-24', className)} />;

  return (
    <div className={clsx('space-y-3', className)}>
      {Array.from({ length: count }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}
