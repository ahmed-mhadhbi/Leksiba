export type Condition = 'New' | 'Used'

export type SellerType = 'Store' | 'Private seller'

export type DealBadge = 'Good deal' | 'Fair price' | 'High price'

export type Motorcycle = {
  id: string
  brand: string
  model: string
  category: string
  price: number
  city: string
  year: number
  mileage: number
  condition: Condition
  sellerType: SellerType
  engineSize: number
  fuelType: string
  transmission: string
  color: string
  paperwork: string
  sellerName: string
  sellerPhone: string
  sellerRating: number
  trustScore: number
  description: string
  deal: DealBadge
  accent: string
  image: string
  gallery: string[]
  imageCredit: string
}

export type Dealer = {
  id: string
  name: string
  city: string
  rating: number
  listings: number
  verified: boolean
  trustScore: number
  specialties: string[]
  image: string
}

export type SellFormValues = {
  brand: string
  model: string
  year: string
  price: string
  city: string
  mileage: string
  engineSize: string
  condition: Condition
  sellerType: SellerType
  phone: string
  description: string
}
