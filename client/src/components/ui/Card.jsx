export default function Card({ as: Component = 'div', className = '', children, ...props }) {
  return (
    <Component
      className={`glass glass-edge glass-hover rounded-2xl ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}
