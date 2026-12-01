export interface FormData {
  client_id: string
  from_name: string
  from_email: string
  phone?: string
  subject: string
  message: string
  extra?: Record<string, string>
}

export interface FormResult {
  success: boolean
  method: 'smtp' | 'none'
  message: string
  error?: string
}
