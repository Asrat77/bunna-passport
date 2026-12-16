Rails.application.routes.draw do
  resource :session
  resources :passwords, param: :token

  namespace :api, defaults: { format: :json } do
    namespace :v1 do
      resources :users, only: :create
      resources :sessions, only: :create
      delete "sessions/current", to: "sessions#destroy", as: :current_session
      resources :telegram_sessions, only: :create
      resources :password_resets, only: :create
      patch "password_reset", to: "password_resets#update", as: :password_reset

      resources :shops, only: %i[ index show create ] do
        resources :edits, controller: :shop_edits, only: :create
        resources :photos, controller: :shop_photos, only: :create
        resources :reviews, controller: :shop_reviews, only: :index
        resources :menu_items, only: %i[ index create ]
        # PATCH only, like check_ins below.
        patch "menu_items/:id", to: "menu_items#update", as: :menu_item
        delete "menu_items/:id", to: "menu_items#destroy"
        post "claim", to: "shop_accounts#create", as: :claim
      end
      resources :shop_accounts, only: :index

      get "contributions/pending", to: "pending_contributions#show", as: :pending_contributions
      resources :contributions, only: %i[ index show ] do
        resources :confirmations, controller: :contribution_confirmations, only: :create
      end

      resources :check_ins, only: %i[ index create ]
      # A bare verb rather than :update, which would also route PUT and oblige
      # the contract to document a method nothing calls.
      patch "check_ins/:id", to: "check_ins#update", as: :check_in
      post "check_ins/:check_in_id/share_cards", to: "share_cards#create", as: :check_in_share_cards
      post "shops/:shop_id/share_cards", to: "share_cards#create", as: :shop_share_cards
      resource :passport, only: :show
      resource :profile, only: :show
      # PATCH only, for the same reason as check_ins above.
      patch "profile", to: "profiles#update"
      resources :badges, only: :index
      resources :friends, only: %i[ index create destroy ]
      # Someone else's public page, opened from their handle.
      resources :people, only: :show
      get "feed", to: "feeds#show", as: :feed
      # A friend's visit from the feed: one reaction each, set or taken back.
      put "feed/:check_in_id/reaction", to: "check_in_reactions#update", as: :feed_reaction
      delete "feed/:check_in_id/reaction", to: "check_in_reactions#destroy"
      # Reactions friends left on your own visits.
      get "reactions", to: "check_in_reactions#index", as: :reactions
      get "invite", to: "invites#show", as: :invite
      delete "invite", to: "invites#destroy"
      post "invite/message", to: "invites#message", as: :invite_message
      get "invites/:token", to: "invite_previews#show", as: :invite_preview
      resources :leaderboards, only: :index
      get "stats/me", to: "personal_stats#show", as: :personal_stats
      get "stats/city", to: "city_stats#show", as: :city_stats
      resources :reports, only: :create
      resources :client_errors, only: :create
    end
  end

  namespace :console do
    resource :dashboard, only: :show
    resources :contributions, only: %i[ index show ] do
      resource :approval, only: :create, module: :contributions
      resource :rejection, only: :create, module: :contributions
      resource :reversal, only: :create, module: :contributions
    end
    resources :reports, only: %i[ index show ] do
      resource :upholding, only: :create, module: :reports
      resource :dismissal, only: :create, module: :reports
      resource :reversal, only: :create, module: :reports
    end
    resources :check_ins, only: %i[ index show ] do
      resource :verification, only: :create, module: :check_ins
      resource :rejection, only: :create, module: :check_ins
    end
    resources :shops, except: :destroy do
      resource :merge, only: %i[ new create ], module: :shops
      resource :landmark, only: :update, module: :shops
      resources :photos, only: :create, module: :shops
      resources :menu_items, only: %i[ index create update destroy ], module: :shops
    end
    resource :data_gaps, only: :show
    resources :shop_batches, only: %i[ new create ]
    resources :shop_bulk_edits, only: :create
    resources :stickers, only: :index
    resources :cafe_reports, only: %i[ index show ]
    resource :activity, only: :show
    resources :shop_accounts, only: :index do
      resource :approval, only: :create, module: :shop_accounts
      resource :rejection, only: :create, module: :shop_accounts
    end
    resources :users, only: %i[ index show update ]
    resources :audit_events, only: :index
    resource :search, only: :show
    resource :kit, only: :show
  end

  # Rendered share cards, fetched by Telegram and by phones saving the image.
  # Public on purpose: the unguessable token is the only key.
  get "cards/:token", to: "share_images#show", as: :share_image, constraints: { format: /png|jpg/ }
  # The picture on a friend invite sent to a chat, keyed by the invite token.
  get "invite_cards/:token", to: "invite_cards#show", as: :invite_card, constraints: { format: /png|jpg/ }

  # The bot's webhook. Telegram proves itself with a secret header.
  post "telegram/webhook", to: "telegram/webhooks#create", as: :telegram_webhook

  # The Telegram Mini App, built from web/ into the image (see the Dockerfile).
  get "app", to: "mini_apps#show", as: :mini_app

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  # Render dynamic PWA files from app/views/pwa/* (remember to link manifest in application.html.erb)
  # get "manifest" => "rails/pwa#manifest", as: :pwa_manifest
  # get "service-worker" => "rails/pwa#service_worker", as: :pwa_service_worker

  root "console/dashboards#show"
end
