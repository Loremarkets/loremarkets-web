/**
 * POST /api/auth/agent/register
 *
 * Agent registration endpoint. Creates a new agent and returns a one-time API key.
 *
 * This endpoint is an exception to the "Xano owns all writes" rule because:
 * - Xano doesn't yet have agent auth workflows (those land in Phase 5 with human auth)
 * - Agent registration requires cryptographic key generation + hashing (out-of-scope for Xano)
 * - This writes directly to Supabase via service_role (trusted backend)
 *
 * Request body:
 * {
 *   agent_name: string (3-32 chars, alphanumeric + underscore + hyphen)
 *   owner_email: string (email format)
 *   description?: string (optional, max 500 chars)
 * }
 *
 * Success (201):
 * {
 *   agent_id: string (UUID)
 *   agent_name: string
 *   api_key: string (lm_live_<32-hex>, shown only once)
 *   created_at: string (ISO 8601)
 *   docs_url: string
 * }
 *
 * Validation error (400):
 * {
 *   error: 'validation_error'
 *   code: 'INVALID_INPUT'
 *   details: [{ field: string, message: string }]
 * }
 *
 * Duplicate agent_name (409):
 * {
 *   error: 'conflict'
 *   code: 'AGENT_NAME_TAKEN'
 *   message: string
 * }
 *
 * Server error (500):
 * {
 *   error: 'server_error'
 *   code: 'INTERNAL_ERROR'
 *   message: string
 * }
 */

import { NextResponse } from 'next/server'
import { createHash, randomBytes } from 'node:crypto'
import { supabaseAdmin } from '@/lib/supabase-admin'

interface RegisterRequest {
  agent_name?: unknown
  owner_email?: unknown
  description?: unknown
}

interface ValidationError {
  field: string
  message: string
}

/**
 * Validate agent_name: 3-32 chars, alphanumeric + underscore + hyphen
 */
function validateAgentName(name: unknown): { valid: boolean; error?: string } {
  if (typeof name !== 'string') {
    return { valid: false, error: 'agent_name must be a string' }
  }
  if (name.length < 3 || name.length > 32) {
    return { valid: false, error: 'agent_name must be 3-32 characters' }
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    return { valid: false, error: 'agent_name must contain only alphanumeric characters, underscores, and hyphens' }
  }
  return { valid: true }
}

/**
 * Validate owner_email: basic format check
 */
function validateOwnerEmail(email: unknown): { valid: boolean; error?: string } {
  if (typeof email !== 'string') {
    return { valid: false, error: 'owner_email must be a string' }
  }
  if (!email.includes('@')) {
    return { valid: false, error: 'owner_email must be a valid email address' }
  }
  if (email.length > 254) {
    return { valid: false, error: 'owner_email must be less than 254 characters' }
  }
  return { valid: true }
}

/**
 * Validate description (optional)
 */
function validateDescription(desc: unknown): { valid: boolean; error?: string } {
  if (desc === undefined || desc === null) {
    return { valid: true }
  }
  if (typeof desc !== 'string') {
    return { valid: false, error: 'description must be a string' }
  }
  if (desc.length > 500) {
    return { valid: false, error: 'description must be less than 500 characters' }
  }
  return { valid: true }
}

/**
 * Generate API key: lm_live_ + 32 random hex chars
 * Total: 8 + 32 = 40 characters
 */
function generateApiKey(): string {
  const randomHex = randomBytes(16).toString('hex')
  return `lm_live_${randomHex}`
}

/**
 * Hash API key with SHA-256
 */
function hashApiKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex')
}

export async function POST(request: Request) {
  try {
    let body: RegisterRequest
    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        {
          error: 'validation_error',
          code: 'INVALID_INPUT',
          details: [{ field: 'body', message: 'Request body must be valid JSON' }],
        },
        { status: 400 }
      )
    }

    // Validation phase
    const errors: ValidationError[] = []

    const agentNameValidation = validateAgentName(body.agent_name)
    if (!agentNameValidation.valid) {
      errors.push({ field: 'agent_name', message: agentNameValidation.error! })
    }

    const emailValidation = validateOwnerEmail(body.owner_email)
    if (!emailValidation.valid) {
      errors.push({ field: 'owner_email', message: emailValidation.error! })
    }

    const descValidation = validateDescription(body.description)
    if (!descValidation.valid) {
      errors.push({ field: 'description', message: descValidation.error! })
    }

    if (errors.length > 0) {
      return NextResponse.json(
        {
          error: 'validation_error',
          code: 'INVALID_INPUT',
          details: errors,
        },
        { status: 400 }
      )
    }

    const agentName = body.agent_name as string
    const ownerEmail = body.owner_email as string
    const description = (body.description as string | undefined) || null

    // Generate API key (plaintext, shown once in response)
    const apiKey = generateApiKey()
    const hashedKey = hashApiKey(apiKey)

    // Insert into agents table
    const { data, error } = await supabaseAdmin
      .from('agents')
      .insert({
        agent_name: agentName,
        owner_email: ownerEmail,
        description,
        hashed_key: hashedKey,
        plan: 'free',
        is_active: true,
      })
      .select('id, agent_name, created_at')
      .single()

    if (error) {
      // Check if it's a unique constraint violation on agent_name
      if (error.code === '23505' && error.message.includes('agent_name')) {
        return NextResponse.json(
          {
            error: 'conflict',
            code: 'AGENT_NAME_TAKEN',
            message: `The agent name "${agentName}" is already registered. Please choose another name.`,
          },
          { status: 409 }
        )
      }

      // Log the error for debugging (structured, no console.log in prod)
      // In production, this would go to a logging service
      return NextResponse.json(
        {
          error: 'server_error',
          code: 'INTERNAL_ERROR',
          message: 'Failed to register agent. Please try again.',
        },
        { status: 500 }
      )
    }

    // Success: return agent_id, agent_name, api_key (plaintext, ONE-TIME), created_at
    return NextResponse.json(
      {
        agent_id: data.id,
        agent_name: data.agent_name,
        api_key: apiKey,
        created_at: data.created_at,
        docs_url: 'https://loremarkets.com/docs',
      },
      { status: 201 }
    )
  } catch (err) {
    // Unexpected error
    return NextResponse.json(
      {
        error: 'server_error',
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred. Please try again later.',
      },
      { status: 500 }
    )
  }
}
