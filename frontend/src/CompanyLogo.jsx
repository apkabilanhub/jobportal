import { companyProfiles } from '../companyProfiles.js'

const palettes = ['navy', 'cobalt', 'steel', 'sky', 'slate', 'ice', 'denim', 'azure']
const logoFiles = {
  infosys: 'infosys.svg',
  'tata consultancy services': 'tcs.svg',
  wipro: 'wipro.svg',
  hcltech: 'hcl.svg',
  'zoho corporation': 'zoho.svg',
  'hdfc bank': 'hdfcbank.svg',
  'icici bank': 'icicibank.svg',
  'axis bank': 'axisbank.svg',
  'bharti airtel': 'airtel.svg',
  indigo: 'indigo.svg',
  zomato: 'zomato.svg',
  swiggy: 'swiggy.svg',
}
const companyByName = new Map(companyProfiles.map((profile) => [profile.companyName.toLowerCase(), profile]))

function getInitials(name) {
  const words = String(name || 'Company')
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s&-]+/)
    .filter(Boolean)
  return (words.length > 1 ? words.slice(0, 2).map((word) => word[0]).join('') : (words[0] || 'C').slice(0, 2)).toUpperCase()
}

function getPalette(name, companyId) {
  const value = String(companyId || name || 'company')
  const hash = [...value].reduce((total, letter) => ((total * 31) + letter.charCodeAt(0)) >>> 0, 7)
  return palettes[hash % palettes.length]
}

export default function CompanyLogo({ companyName, companyId, size = 'medium', className = '' }) {
  const palette = getPalette(companyName, companyId)
  const normalizedName = String(companyName || '').trim().toLowerCase()
  const logoFile = logoFiles[normalizedName]
  const company = companyByName.get(normalizedName)
  const localLogoFile = logoFile || (company && company.logoFormat !== 'remote' ? `brand-${company.logoSlug}.${company.logoFormat}` : null)
  const officialSiteLogoUrl = company
    ? `https://www.google.com/s2/favicons?sz=128&domain_url=${encodeURIComponent(company.website)}`
    : null
  const logoUrl = localLogoFile ? `/company-logos/${localLogoFile}` : officialSiteLogoUrl
  const logoIdentity = localLogoFile || (company ? `official-site:${company.logoDomain}` : undefined)
  return (
    <span className={`company-logo-mark company-logo-${palette} company-logo-${size} ${logoUrl ? 'company-logo-brand' : ''} ${className}`.trim()} data-company-logo={logoIdentity} aria-hidden="true">
      <span className="company-logo-sigil">{getInitials(companyName)}</span>
      {logoUrl ? <img className="company-logo-image" src={logoUrl} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(event) => {
        if (localLogoFile && officialSiteLogoUrl && event.currentTarget.dataset.fallbackUsed !== 'true') {
          event.currentTarget.dataset.fallbackUsed = 'true'
          event.currentTarget.src = officialSiteLogoUrl
          return
        }
        event.currentTarget.style.display = 'none'
        event.currentTarget.parentElement?.classList.remove('company-logo-brand')
      }} /> : <span className="company-logo-orbit" />}
    </span>
  )
}
