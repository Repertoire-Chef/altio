import { useSips } from '@/api/plans';
import { useBalance } from '@/api/queries';
import { HomeActive } from '@/features/home/HomeActive';
import { HomeNew } from '@/features/home/HomeNew';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';

/** Home and Home-New share this route: Home-New until there is any money or SIP (DESIGN.md §5). */
export default function HomeTab() {
  const { data, isError, refetch } = useBalance();
  const sips = useSips();
  useRefreshOnFocus(refetch);
  if (!data) return isError ? <HomeNew /> : null;
  const isNew = Number(data.totalUsd) === 0 && data.holdings.length === 0 && sips.length === 0;
  return isNew ? <HomeNew /> : <HomeActive balance={data} />;
}
