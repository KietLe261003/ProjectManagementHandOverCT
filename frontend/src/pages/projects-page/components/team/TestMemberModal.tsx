import { useState } from 'react'
import { MemberDetailModal } from './MemberDetailModal'

// Simple test component
export function TestMemberModal() {
  const [isOpen, setIsOpen] = useState(false)
  
  return (
    <div>
      <button onClick={() => setIsOpen(true)}>Test Modal</button>
      <MemberDetailModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        memberUser="test@example.com"
        memberName="Test User"
      />
    </div>
  )
}