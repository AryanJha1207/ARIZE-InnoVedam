import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Redacted } from './Redacted'

describe('Redacted', () => {
  it('renders an accessible restricted placeholder', () => {
    const markup = renderToStaticMarkup(<Redacted />)
    expect(markup).toContain('aria-label="Restricted"')
    expect(markup).toContain('REDACTED')
    expect(markup).toContain('hatch')
  })
})
