import { Link } from 'react-router';
import { EmptyState } from '../components/EmptyState';
import { TopBar } from '../components/layout/TopBar';

export function NotFound({ what = 'page' }: { what?: string }) {
  return (
    <>
      <TopBar title="Not found" />
      <div className="panel">
        <EmptyState
          title={`This ${what} doesn’t exist, or it was deleted.`}
          action={
            <Link to="/" className="btn">
              Go to the dashboard
            </Link>
          }
        />
      </div>
    </>
  );
}
