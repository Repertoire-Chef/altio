import { HomeActive } from '@/features/home/HomeActive';
import { HomeNew } from '@/features/home/HomeNew';
import { isNewAccount } from '@/mock/account';

/** Home and Home-New share this route: Home-New until there is any money or SIP. */
export default function HomeTab() {
  return isNewAccount ? <HomeNew /> : <HomeActive />;
}
