import { useLocation } from 'react-router-dom'
import collegeLogo from '../../assets/images/college-logo.png'
import { getLocaleFromPathname, type Locale } from '../../i18n/locale'

export function Brand({ light = false, locale }: { light?: boolean; locale?: Locale }) {
  const { pathname } = useLocation()
  const activeLocale = locale ?? getLocaleFromPathname(pathname)
  const isAmharic = activeLocale === 'am'

  return (
    <div className={`brand ${light ? 'brand-light' : ''}`}>
      <div className="brand-mark">
        <img
          src={collegeLogo}
          alt={isAmharic ? 'ቅዱስ እንጦንዮስ ቴክኒክና ሞያ ኮሌጅ አርማ' : "Saint Anthony's College Crest"}
        />
      </div>
      <div className="brand-text">
        <span className="brand-name">
          {isAmharic ? 'ቅዱስ እንጦንዮስ' : "Saint Anthony's"}
        </span>
        <span className="brand-sub">
          {isAmharic ? 'ቴክኒክና ሞያ ኮሌጅ' : 'Technical & Vocational College'}
        </span>
      </div>
    </div>
  )
}
