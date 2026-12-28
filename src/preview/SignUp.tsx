import type { Device } from '../store';
import { I, cx } from './bits';

// The site's own sign up on authorize.dailywire.com, measured from the live page. It's white in dark mode too.
// On a computer it opens in a small window (484 by 728). On a phone it takes the whole screen.
// The CMS doesn't edit anything here, so it's only the way from "no account" to the plans.
const B = import.meta.env.BASE_URL + 'img/';

export function SignUp({ device, onDone, onClose }: { device: Device; onDone: () => void; onClose: () => void }) {
  const m = device === 'mobile';
  return (
    <div className={cx('dw-auth', m ? 'is-m' : 'is-d')} role="dialog" aria-modal aria-label="Sign Up">
      {!m && (
        <div className="dw-auth-bar">
          <span>authorize.dailywire.com</span>
          <button type="button" onClick={onClose} aria-label="Close">
            <I n="x" s={16} />
          </button>
        </div>
      )}
      <div className="dw-auth-in">
        <button type="button" className="dw-auth-logo" onClick={onClose} aria-label="Back to Daily Wire">
          <img src={`${B}auth-logo.svg`} width={227} height={23} alt="" />
        </button>
        <p className="dw-auth-tabs">
          <span>Log In</span>
          <b>Sign Up</b>
        </p>
        <button type="button" className="dw-auth-soc" onClick={onDone}>
          <img src={`${B}auth-apple.svg`} width={22} height={22} alt="" />
          Continue with Apple
        </button>
        <button type="button" className="dw-auth-soc" onClick={onDone}>
          <i style={{ backgroundImage: `url(${B}auth-google.svg)` }} />
          Continue with Google
        </button>
        <p className="dw-auth-or">
          <span>or</span>
        </p>
        {['E-mail', 'Password', 'First name', 'Last name'].map((x) => (
          <span key={x} className="dw-auth-f">
            {x}
          </span>
        ))}
        <p className="dw-auth-human">
          <i />
          Verify you are human
        </p>
        <p className="dw-auth-terms">
          By selecting "Agree &amp; Create Account," you agree to the Daily Wire <u>Terms of Use</u> and have read the <u>Privacy Policy</u>.
        </p>
        <button type="button" className="dw-auth-go" onClick={onDone}>
          Agree &amp; Create Account
        </button>
      </div>
    </div>
  );
}
