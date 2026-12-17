/**
 * @kt/client — UI components
 *
 * Small, dependency-free React components for building client-side Kt UIs.
 * Each renders plain HTML elements so they work with any CSS setup.
 *
 * @example
 *   import { Button, Input, Form, Card, Container, Link } from '@kt/client';
 *
 *   <Card>
 *     <Form onSubmit={handleSubmit}>
 *       <Input name="email" type="email" placeholder="Email" required />
 *       <Button type="submit">Sign in</Button>
 *     </Form>
 *   </Card>
 */

import {
  createElement,
  useState,
  type ReactNode,
  type FormEventHandler,
  type ChangeEventHandler,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
} from 'react';

/** Base props accepted by most components. */
export interface BaseProps {
  children?: ReactNode;
  className?: string;
  style?: Record<string, string | number>;
}

/**
 * `Button` — renders a `<button>`.
 *
 * @example
 *   <Button type="submit" variant="primary" disabled={loading}>
 *     Save
 *   </Button>
 */
export function Button(props: {
  children?: ReactNode;
  className?: string;
  style?: Record<string, string | number>;
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  disabled?: boolean;
  onClick?: (event: Event) => void;
}) {
  const { children, className, style, type = 'button', variant = 'primary',
    disabled, onClick } = props;

  const base =
    'inline-flex items-center justify-center rounded-md border font-medium transition-colors ' +
    'focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none';
  const variants: Record<string, string> = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500',
    secondary: 'bg-gray-200 text-gray-900 hover:bg-gray-300 focus:ring-gray-400',
    outline: 'border-transparent bg-transparent hover:bg-gray-100 focus:ring-gray-400',
    ghost: 'bg-transparent hover:bg-gray-100 focus:ring-gray-400',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
  };

  return createElement(
    'button',
    {
      type,
      className: [base, variants[variant], className].filter(Boolean).join(' '),
      style,
      disabled,
      onClick,
    },
    children
  );
}

/**
 * `Input` — renders an `<input>` with a label helper.
 *
 * @example
 *   <Input name="email" type="email" label="Email address" placeholder="you@example.com" required />
 */
export function Input(props: {
  name: string;
  label?: string;
  type?: string;
  value?: string | number;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  style?: Record<string, string | number>;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  id?: string;
}) {
  const {
    name, label, type = 'text', value, placeholder, required, disabled,
    className, style, onChange, id,
  } = props;

  const inputId = id || name;
  return createElement(
    'div',
    { className: 'field', style },
    label ? createElement('label', { htmlFor: inputId, className: 'field-label' }, label) : null,
    createElement('input', {
      id: inputId,
      name,
      type,
      value,
      placeholder,
      required,
      disabled,
      className: 'field-input',
      onChange,
    })
  );
}

/**
 * `Form` — renders a `<form>` with an optional submit handler.
 *
 * @example
 *   <Form onSubmit={handleSubmit} className="auth-form">
 *     <Input name="email" type="email" required />
 *     <Button type="submit">Sign in</Button>
 *   </Form>
 */
export function Form(props: {
  children?: ReactNode;
  className?: string;
  style?: Record<string, string | number>;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  action?: string;
  method?: 'get' | 'post' | 'put' | 'delete';
}) {
  const { children, className, style, onSubmit, action, method } = props;
  return createElement(
    'form',
    { className, style, action, method, onSubmit },
    children
  );
}

/**
 * `Card` — a bordered content wrapper.
 *
 * @example
 *   <Card className="profile-card">
 *     <h2>Profile</h2>
 *   </Card>
 */
export function Card(props: BaseProps) {
  const { children, className, style } = props;
  return createElement(
    'div',
    {
      className: ['card', className].filter(Boolean).join(' '),
      style,
    },
    children
  );
}

/**
 * `Container` — a centered max-width container.
 *
 * @example
 *   <Container className="page">
 *     <h1>Home</h1>
 *   </Container>
 */
export function Container(props: BaseProps) {
  const { children, className, style } = props;
  return createElement(
    'div',
    {
      className: ['container', className].filter(Boolean).join(' '),
      style,
    },
    children
  );
}

/**
 * `Link` — an anchor link.
 *
 * @example
 *   <Link href="/profile">View profile</Link>
 */
export function Link(props: {
  href: string;
  children?: ReactNode;
  className?: string;
  style?: Record<string, string | number>;
  target?: string;
  rel?: string;
}) {
  const { href, children, className, style, target, rel } = props;
  return createElement(
    'a',
    { href, className, style, target, rel },
    children
  );
}

/** ButtonHTMLAttributes re-exported for consumers who need native button props. */
export type { ButtonHTMLAttributes, InputHTMLAttributes };

export default { Button, Input, Form, Card, Container, Link };
