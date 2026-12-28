import '@testing-library/jest-dom/vitest'
import { fireEvent, render } from '@testing-library/react'
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import CompanyLogo from '../src/CompanyLogo'
import { companyProfiles } from '../../scripts/companyProfiles.js'

const originalLogoFiles = [
  'infosys.svg', 'tcs.svg', 'wipro.svg', 'hcl.svg', 'zoho.svg', 'hdfcbank.svg',
  'icicibank.svg', 'axisbank.svg', 'airtel.svg', 'indigo.svg', 'zomato.svg', 'swiggy.svg',
]

describe('company logos', () => {
  it('renders a brand image for all 500 real company profiles', () => {
    const { container } = render(
      <div>{companyProfiles.map(({ companyName }) => <CompanyLogo key={companyName} companyName={companyName} />)}</div>,
    )
    const images = [...container.querySelectorAll('.company-logo-image')]

    expect(images).toHaveLength(500)
    expect(images.slice(0, 12).map((image) => image.getAttribute('src'))).toEqual([
      '/company-logos/infosys.svg', '/company-logos/tcs.svg', '/company-logos/wipro.svg',
      '/company-logos/hcl.svg', '/company-logos/zoho.svg', '/company-logos/hdfcbank.svg',
      '/company-logos/icicibank.svg', '/company-logos/axisbank.svg', '/company-logos/airtel.svg',
      '/company-logos/indigo.svg', '/company-logos/zomato.svg', '/company-logos/swiggy.svg',
    ])
    expect(images.slice(12, 100).map((image) => image.getAttribute('src'))).toEqual(
      companyProfiles.slice(12, 100).map(({ logoSlug, logoFormat }) => `/company-logos/brand-${logoSlug}.${logoFormat}`),
    )
    expect(images.slice(100).map((image) => image.src)).toEqual(
      companyProfiles.slice(100).map(({ website }) => `https://www.google.com/s2/favicons?sz=128&domain_url=${encodeURIComponent(website)}`),
    )
  })

  it('has a bundled logo asset for every company', () => {
    const allBundledLogosExist = companyProfiles.slice(0, 100).every(({ logoSlug, logoFormat }, index) => {
      const logoFile = index < originalLogoFiles.length ? originalLogoFiles[index] : `brand-${logoSlug}.${logoFormat}`
      return existsSync(`${process.cwd()}/public/company-logos/${logoFile}`)
    })

    expect(companyProfiles).toHaveLength(500)
    expect(allBundledLogosExist).toBe(true)
    expect(companyProfiles.slice(100).every(({ logoFormat, website }) => logoFormat === 'remote' && website.startsWith('https://'))).toBe(true)
    expect(companyProfiles.every(({ website }) => website.startsWith('https://'))).toBe(true)
  })

  it('falls back to the official-site favicon if a bundled logo is missing', () => {
    const { container } = render(<CompanyLogo companyName="Oracle" />)
    const image = container.querySelector('.company-logo-image')
    fireEvent.error(image)

    expect(image.src).toContain('https://www.google.com/s2/favicons?')
    expect(image.src).toContain('oracle.com')
  })

  it('keeps the same size class for branded and fallback marks', () => {
    const { container } = render(<div>
      <CompanyLogo companyName="Infosys" size="large" />
      <CompanyLogo companyName="   " size="large" />
    </div>)
    const marks = container.querySelectorAll('.company-logo-mark')
    expect(marks).toHaveLength(2)
    expect(marks[0]).toHaveClass('company-logo-large')
    expect(marks[1]).toHaveClass('company-logo-large')
    expect(marks[1].querySelector('.company-logo-sigil')).toHaveTextContent('C')
  })
})
