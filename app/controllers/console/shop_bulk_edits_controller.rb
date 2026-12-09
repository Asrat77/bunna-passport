# The bulk edit form at the foot of the shop list.
class Console::ShopBulkEditsController < Console::BaseController
  def create
    edit = Shop::BulkEdit.new(bulk_params.merge(editor: Current.user))
    if (count = edit.apply!)
      redirect_to console_shops_path(filters), notice: "#{count} #{"café".pluralize(count)} updated."
    else
      redirect_to console_shops_path(filters), alert: edit.errors.full_messages.to_sentence
    end
  end

  private
    def bulk_params
      params.expect(shop_bulk_edit: [ :price_band, :status, :opens, :closes, { shop_ids: [], days: [], amenities: {} } ])
        .to_h.symbolize_keys
    rescue ActionController::ParameterMissing
      {}
    end

    # Back to the same filtered page the edit was made from.
    def filters
      params.permit(filters: Console::ShopsController::FILTER_KEYS)[:filters].to_h
    end
end
