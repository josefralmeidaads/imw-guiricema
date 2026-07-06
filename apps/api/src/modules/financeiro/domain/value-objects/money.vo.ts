export class Money {
  private readonly cents: number

  private constructor(cents: number) {
    if (!Number.isInteger(cents)) {
      throw new Error('Money deve ser armazenado em centavos inteiros')
    }
    this.cents = cents
  }

  static fromReais(reais: number): Money {
    return new Money(Math.round(reais * 100))
  }

  static fromCents(cents: number): Money {
    return new Money(cents)
  }

  static zero(): Money {
    return new Money(0)
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents)
  }

  subtract(other: Money): Money {
    return new Money(this.cents - other.cents)
  }

  multiply(factor: number): Money {
    return new Money(Math.round(this.cents * factor))
  }

  isGreaterThan(other: Money): boolean {
    return this.cents > other.cents
  }

  toCents(): number {
    return this.cents
  }

  toReais(): number {
    return this.cents / 100
  }

  toBRL(): string {
    return (this.cents / 100).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    })
  }
}
