import { useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { errorText, updateFamily } from '../cloud/households'
import type { Household } from '../cloud/households'
import { signOut } from '../cloud/supabase'
import { family as localFamily } from '../data'

interface Props {
  session: Session
  household: Household | null
  /** Called after the owner re-uploads the family, so the screen can reload it */
  onFamilyUpdated: () => void
}

/** Who's signed in, the family code to share, and sign out. */
export function AccountBar({ session, household, onFamilyUpdated }: Props) {
  const [note, setNote] = useState<string | null>(null)
  const name = session.user.user_metadata?.full_name ?? session.user.email

  async function shareCode(code: string) {
    const text = `Join our family on Aaj Kya Banega: open ${window.location.origin}${import.meta.env.BASE_URL}, sign in with Google and enter the family code ${code}`
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        setNote('Invite copied. Paste it into WhatsApp or a message.')
      }
    } catch {
      // The person closed the share sheet; nothing to do.
    }
  }

  async function reupload(id: string) {
    const ok = confirm(
      'Replace your family online with data/private/my-family.json? Any changes made with "Edit family" will be lost.',
    )
    if (!ok) return
    try {
      await updateFamily(id, localFamily)
      setNote('Family updated from your private file.')
      onFamilyUpdated()
    } catch (e) {
      setNote(errorText(e))
    }
  }

  return (
    <section className="account-bar">
      <span>
        👤 {name}
        {household && ` · ${household.role === 'owner' ? 'owner' : 'member'}`}
      </span>
      {household && (
        <span className="family-code">
          Family code <code>{household.joinCode}</code>
          <button type="button" className="link" onClick={() => shareCode(household.joinCode)}>
            Invite
          </button>
        </span>
      )}
      {household?.role === 'owner' && __HAS_REAL_FAMILY__ && (
        <button type="button" className="link" onClick={() => reupload(household.id)}>
          Update family from private file
        </button>
      )}
      <button type="button" className="link" onClick={() => signOut()}>
        Sign out
      </button>
      {note && <span className="note">{note}</span>}
    </section>
  )
}
